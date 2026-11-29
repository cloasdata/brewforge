from typing import Any, ClassVar

from litestar import Controller, delete, get, patch, post
from litestar.exceptions import ClientException, NotFoundException
from litestar.status_codes import HTTP_201_CREATED, HTTP_423_LOCKED
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import Recipe
from brewforge.schemas import (
    BrewDetailRead,
    CreateBrewFromRecipeRequest,
    RecipeCreate,
    RecipeDetailRead,
    RecipeSummaryRead,
    RecipeUpdate,
)
from brewforge.services import brew_service, recipe_service


class RecipesController(Controller):
    path = "/api/recipes"
    tags: ClassVar[list[str]] = ["Recipes"]

    @get("/")
    async def list_recipes(
        self,
        session: AsyncSession,
        search: str | None = None,
    ) -> list[RecipeSummaryRead]:
        res = await session.execute(select(Recipe).order_by(Recipe.updated_at.desc(), Recipe.id.desc()))
        recipes = list(res.scalars().all())
        if search:
            q = search.strip().lower()
            recipes = [
                r
                for r in recipes
                if q in r.name.lower() or q in r.style.lower() or q in r.description.lower()
            ]
        return [recipe_service.to_recipe_summary(r) for r in recipes]

    @post("/", status_code=HTTP_201_CREATED)
    async def create_recipe(self, session: AsyncSession, data: RecipeCreate) -> RecipeDetailRead:
        recipe = await recipe_service.create_recipe(session, data)
        return recipe_service.to_recipe_detail(recipe)

    @get("/{recipe_id:int}")
    async def get_recipe(self, session: AsyncSession, recipe_id: int) -> RecipeDetailRead:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        return recipe_service.to_recipe_detail(recipe)

    @patch("/{recipe_id:int}")
    async def update_recipe(
        self, session: AsyncSession, recipe_id: int, data: RecipeUpdate
    ) -> RecipeDetailRead:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        fields = data.model_dump(exclude_unset=True)
        # Locked recipes may only be unlocked (`is_locked: false`)
        if recipe.is_locked and not (set(fields.keys()) == {"is_locked"} and fields["is_locked"] is False):
            raise ClientException(
                detail="Dieses Rezept ist gesperrt. Bitte zuerst entsperren, um Änderungen vorzunehmen.",
                status_code=HTTP_423_LOCKED,
            )
        updated = await recipe_service.update_recipe(session, recipe, data)
        return recipe_service.to_recipe_detail(updated)

    @delete("/{recipe_id:int}")
    async def delete_recipe(self, session: AsyncSession, recipe_id: int) -> None:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        await session.delete(recipe)
        await session.flush()

    @post("/{recipe_id:int}/clone", status_code=HTTP_201_CREATED)
    async def clone_recipe(self, session: AsyncSession, recipe_id: int) -> RecipeDetailRead:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        cloned = await recipe_service.clone_recipe(session, recipe)
        return recipe_service.to_recipe_detail(cloned)

    @post("/{recipe_id:int}/create-brew", status_code=HTTP_201_CREATED)
    async def create_brew_from_recipe(
        self,
        session: AsyncSession,
        recipe_id: int,
        data: CreateBrewFromRecipeRequest,
    ) -> BrewDetailRead:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        brew = await recipe_service.create_brew_from_recipe(session, recipe, data)
        return brew_service.to_brew_detail(brew)

    @get("/{recipe_id:int}/export")
    async def export_recipe(self, session: AsyncSession, recipe_id: int) -> dict[str, Any]:
        recipe = await session.get(Recipe, recipe_id)
        if recipe is None:
            raise NotFoundException(detail="Rezept nicht gefunden.")
        return recipe_service.export_recipe_dict(recipe)

    @post("/import", status_code=HTTP_201_CREATED)
    async def import_recipe(self, session: AsyncSession, data: dict[str, Any]) -> RecipeDetailRead:
        try:
            recipe = await recipe_service.import_recipe_dict(session, data)
        except (ValueError, TypeError, KeyError) as exc:
            raise ClientException(detail=f"Import fehlgeschlagen: {exc}") from exc
        return recipe_service.to_recipe_detail(recipe)
