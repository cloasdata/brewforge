from typing import Any, ClassVar

from litestar import Controller, Request, delete, get, patch, post
from litestar.datastructures import State
from litestar.exceptions import (
    ClientException,
    NotAuthorizedException,
    NotFoundException,
    PermissionDeniedException,
)
from litestar.status_codes import HTTP_200_OK, HTTP_201_CREATED, HTTP_409_CONFLICT
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.config import settings
from brewforge.db.seed import seed_demo_data_if_empty
from brewforge.models import User
from brewforge.schemas import (
    AuthLoginRequest,
    AuthSetupRequest,
    AuthStatusResponse,
    AuthTokenResponse,
    ChangePasswordRequest,
    UserCreateRequest,
    UserRead,
    UserUpdateRequest,
)
from brewforge.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def _extract_bearer_token(request: Request[Any, Any, Any]) -> str | None:
    header = request.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip()
    return None


class AuthController(Controller):
    path = "/api/auth"
    tags: ClassVar[list[str]] = ["Authentication"]

    @get("/status")
    async def status(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        state: State,
    ) -> AuthStatusResponse:
        auth_enabled = bool(getattr(state, "auth_enabled", settings.auth_enabled))
        user_count = int((await session.execute(select(func.count(User.id)))).scalar_one() or 0)
        initialized = user_count > 0

        user_read: UserRead | None = None
        authenticated = not auth_enabled
        token = _extract_bearer_token(request)
        if token:
            payload = decode_access_token(token)
            if payload and payload.get("sub"):
                try:
                    uid = int(payload["sub"])
                    user = await session.get(User, uid)
                    if user is not None:
                        user_read = UserRead.model_validate(user)
                        authenticated = True
                except ValueError:
                    pass

        return AuthStatusResponse(
            auth_enabled=auth_enabled,
            initialized=initialized,
            authenticated=authenticated,
            user=user_read,
            public_base_url=settings.public_base_url,
        )

    @post("/setup", status_code=HTTP_201_CREATED)
    async def setup(
        self,
        session: AsyncSession,
        data: AuthSetupRequest,
    ) -> AuthTokenResponse:
        user_count = int((await session.execute(select(func.count(User.id)))).scalar_one() or 0)
        if user_count > 0:
            raise ClientException(
                detail="Ein Admin-Konto wurde bereits eingerichtet. Bitte normal anmelden.",
                status_code=HTTP_409_CONFLICT,
            )

        username = data.username.strip().lower()
        user = User(
            username=username,
            display_name=data.display_name.strip() or username,
            password_hash=hash_password(data.password),
            is_admin=True,
            role="braumeister",
        )
        session.add(user)
        await session.flush()

        if data.load_demo_data:
            await seed_demo_data_if_empty(session)

        await session.refresh(user)
        token = create_access_token(
            user_id=user.id, username=user.username, is_admin=user.is_admin, role=user.role
        )
        return AuthTokenResponse(access_token=token, user=UserRead.model_validate(user))

    @post("/login", status_code=HTTP_200_OK)
    async def login(
        self,
        session: AsyncSession,
        data: AuthLoginRequest,
    ) -> AuthTokenResponse:
        username = data.username.strip().lower()
        user = (
            await session.execute(select(User).where(User.username == username))
        ).scalar_one_or_none()
        if user is None or not verify_password(data.password, user.password_hash):
            raise NotAuthorizedException(detail="Benutzername oder Passwort ungültig.")

        effective_role = "braumeister" if (user.role == "braumeister" or user.is_admin) else "braugeselle"
        token = create_access_token(
            user_id=user.id,
            username=user.username,
            is_admin=(effective_role == "braumeister"),
            role=effective_role,
        )
        return AuthTokenResponse(access_token=token, user=UserRead.model_validate(user))

    @post("/change-password", status_code=HTTP_200_OK)
    async def change_password(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        data: ChangePasswordRequest,
    ) -> dict[str, str]:
        token = _extract_bearer_token(request)
        payload = decode_access_token(token) if token else None
        if not payload or not payload.get("sub"):
            raise NotAuthorizedException(detail="Anmeldung erforderlich.")

        user = await session.get(User, int(payload["sub"]))
        if user is None:
            raise NotAuthorizedException(detail="Benutzer nicht gefunden.")
        if not verify_password(data.current_password, user.password_hash):
            raise ClientException(detail="Aktuelles Passwort ist nicht korrekt.")

        user.password_hash = hash_password(data.new_password)
        await session.flush()
        return {"status": "ok", "message": "Passwort erfolgreich geändert."}

    @staticmethod
    def _ensure_braumeister(request: Request[Any, Any, Any]) -> None:
        role = getattr(request.state, "auth_role", "braumeister")
        if role != "braumeister":
            raise PermissionDeniedException(
                detail="Benutzerverwaltung ist nur für Braumeister verfügbar."
            )

    @get("/users")
    async def list_users(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
    ) -> list[UserRead]:
        self._ensure_braumeister(request)
        users = list((await session.execute(select(User).order_by(User.id.asc()))).scalars().all())
        return [UserRead.model_validate(u) for u in users]

    @post("/users", status_code=HTTP_201_CREATED)
    async def create_user(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        data: UserCreateRequest,
    ) -> UserRead:
        self._ensure_braumeister(request)
        username = data.username.strip().lower()
        existing = (
            await session.execute(select(User.id).where(User.username == username).limit(1))
        ).scalar_one_or_none()
        if existing is not None:
            raise ClientException(
                detail=f"Benutzername „{username}“ ist bereits vergeben.",
                status_code=HTTP_409_CONFLICT,
            )
        user = User(
            username=username,
            display_name=data.display_name.strip() or username,
            password_hash=hash_password(data.password),
            role=data.role,
            is_admin=(data.role == "braumeister"),
        )
        session.add(user)
        await session.flush()
        await session.refresh(user)
        return UserRead.model_validate(user)

    @patch("/users/{user_id:int}")
    async def update_user(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        user_id: int,
        data: UserUpdateRequest,
    ) -> UserRead:
        self._ensure_braumeister(request)
        user = await session.get(User, user_id)
        if user is None:
            raise NotFoundException(detail="Benutzer nicht gefunden.")

        if data.role is not None and data.role != user.role:
            if user.role == "braumeister" and data.role != "braumeister":
                master_count = int(
                    (
                        await session.execute(
                            select(func.count(User.id)).where(User.role == "braumeister")
                        )
                    ).scalar_one()
                    or 0
                )
                if master_count <= 1:
                    raise ClientException(
                        detail="Der letzte Braumeister kann nicht herabgestuft werden.",
                        status_code=HTTP_409_CONFLICT,
                    )
            user.role = data.role
            user.is_admin = data.role == "braumeister"

        if data.display_name is not None:
            user.display_name = data.display_name.strip() or user.username

        if data.password is not None:
            user.password_hash = hash_password(data.password)

        await session.flush()
        await session.refresh(user)
        return UserRead.model_validate(user)

    @delete("/users/{user_id:int}")
    async def delete_user(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        user_id: int,
    ) -> None:
        self._ensure_braumeister(request)
        current_uid = getattr(request.state, "auth_user_id", None)
        if current_uid is not None and current_uid == user_id:
            raise ClientException(detail="Das eigene Konto kann nicht gelöscht werden.")

        user = await session.get(User, user_id)
        if user is None:
            raise NotFoundException(detail="Benutzer nicht gefunden.")

        if user.role == "braumeister" or user.is_admin:
            master_count = int(
                (
                    await session.execute(
                        select(func.count(User.id)).where(User.role == "braumeister")
                    )
                ).scalar_one()
                or 0
            )
            if master_count <= 1:
                raise ClientException(
                    detail="Der letzte Braumeister kann nicht gelöscht werden.",
                    status_code=HTTP_409_CONFLICT,
                )

        await session.delete(user)
        await session.flush()
