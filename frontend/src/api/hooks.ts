import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "./client";
import type {
  AppSettings,
  BrewDetail,
  BreweryProfile,
  BrewSummary,
  CalendarEvent,
  CalendarOverview,
  Customer,
  DashboardStats,
  Equipment,
  HealthResponse,
  Hop,
  Malt,
  MiscIngredient,
  OpenBreweryDbSubmission,
  Order,
  PublicBeerProfile,
  PublicLanding,
  PublicTastingSession,
  RecipeDetail,
  RecipeSummary,
  Supplier,
  TastingSession,
  UserInfo,
  UserRole,
  WaterProfile,
  Yeast,
} from "./types";

// --- System, Brewery & Suppliers ---
export const useHealth = () =>
  useQuery({
    queryKey: ["health"],
    queryFn: () => apiRequest<HealthResponse>("/api/health"),
    staleTime: 30_000,
  });

export const useBrewery = () =>
  useQuery({
    queryKey: ["brewery"],
    queryFn: () => apiRequest<BreweryProfile>("/api/brewery"),
    staleTime: 60_000,
  });

export const useUpdateBrewery = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<BreweryProfile>) =>
      apiRequest<BreweryProfile>("/api/brewery", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(["brewery"], updated);
      qc.invalidateQueries({ queryKey: ["public-landing"] });
      qc.invalidateQueries({ queryKey: ["public-beer-profile"] });
    },
  });
};

export const useSuppliers = () =>
  useQuery({
    queryKey: ["suppliers"],
    queryFn: () => apiRequest<Supplier[]>("/api/suppliers"),
  });

export const useSupplierMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["suppliers"] });
    qc.invalidateQueries({ queryKey: ["malts"] });
    qc.invalidateQueries({ queryKey: ["hops"] });
    qc.invalidateQueries({ queryKey: ["yeasts"] });
    qc.invalidateQueries({ queryKey: ["misc"] });
  };
  return {
    create: useMutation({
      mutationFn: (payload: Partial<Supplier>) =>
        apiRequest<Supplier>("/api/suppliers", { method: "POST", body: JSON.stringify(payload) }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Partial<Supplier> }) =>
        apiRequest<Supplier>(`/api/suppliers/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => apiRequest<void>(`/api/suppliers/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
};

export const useDashboard = () =>
  useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiRequest<DashboardStats>("/api/dashboard"),
  });

// --- Equipment ---
export const useEquipment = () =>
  useQuery({
    queryKey: ["equipment"],
    queryFn: () => apiRequest<Equipment[]>("/api/equipment"),
  });

export const useCreateEquipment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<Equipment>) =>
      apiRequest<Equipment>("/api/equipment", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["equipment"] }),
  });
};

export const useUpdateEquipment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Equipment> }) =>
      apiRequest<Equipment>(`/api/equipment/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["equipment"] }),
  });
};

export const useDeleteEquipment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<void>(`/api/equipment/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["equipment"] }),
  });
};

// --- Ingredients ---
export const useMalts = () =>
  useQuery({ queryKey: ["malts"], queryFn: () => apiRequest<Malt[]>("/api/ingredients/malts") });

export const useHops = () =>
  useQuery({ queryKey: ["hops"], queryFn: () => apiRequest<Hop[]>("/api/ingredients/hops") });

export const useYeasts = () =>
  useQuery({ queryKey: ["yeasts"], queryFn: () => apiRequest<Yeast[]>("/api/ingredients/yeasts") });

export const useMiscIngredients = () =>
  useQuery({
    queryKey: ["misc"],
    queryFn: () => apiRequest<MiscIngredient[]>("/api/ingredients/misc"),
  });

export const useWaterProfiles = () =>
  useQuery({
    queryKey: ["water-profiles"],
    queryFn: () => apiRequest<WaterProfile[]>("/api/ingredients/water-profiles"),
  });

export function useIngredientMutations<T extends { id: number }>(
  endpoint: string,
  queryKey: string
) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [queryKey] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  return {
    create: useMutation({
      mutationFn: (payload: Partial<T>) =>
        apiRequest<T>(`/api/ingredients/${endpoint}`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Partial<T> }) =>
        apiRequest<T>(`/api/ingredients/${endpoint}/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) =>
        apiRequest<void>(`/api/ingredients/${endpoint}/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
}

// --- Recipes (Normalized Recipe Templates) ---
export const useRecipes = (search?: string) =>
  useQuery({
    queryKey: ["recipes", search ?? ""],
    queryFn: () => {
      const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      return apiRequest<RecipeSummary[]>(`/api/recipes${qs}`);
    },
  });

export const useRecipe = (recipeId: number) =>
  useQuery({
    queryKey: ["recipe", recipeId],
    queryFn: () => apiRequest<RecipeDetail>(`/api/recipes/${recipeId}`),
    enabled: Number.isFinite(recipeId) && recipeId > 0,
  });

export const useCreateRecipe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<RecipeDetail>("/api/recipes", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

export const useUpdateRecipe = (recipeId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<RecipeDetail>(`/api/recipes/${recipeId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(["recipe", recipeId], updated);
      qc.invalidateQueries({ queryKey: ["recipes"] });
    },
  });
};

export const useDeleteRecipe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<void>(`/api/recipes/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

export const useCloneRecipe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest<RecipeDetail>(`/api/recipes/${id}/clone`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recipes"] }),
  });
};

export const useCreateBrewFromRecipe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      recipeId,
      payload,
    }: {
      recipeId: number;
      payload: {
        brew_number?: number | null;
        name?: string;
        target_volume_l?: number;
        equipment_id?: number | null;
        water_profile_id?: number | null;
        brewed_at?: string | null;
      };
    }) =>
      apiRequest<BrewDetail>(`/api/recipes/${recipeId}/create-brew`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (_brew, vars) => {
      qc.invalidateQueries({ queryKey: ["brews"] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["recipe", vars.recipeId] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
};

// --- Brews (Concrete Numbered Batches) ---
export const useBrews = (status?: string, search?: string) =>
  useQuery({
    queryKey: ["brews", status ?? "alle", search ?? ""],
    queryFn: () => {
      const params = new URLSearchParams();
      if (status && status !== "alle") params.set("status", status);
      if (search?.trim()) params.set("search", search.trim());
      const qs = params.toString();
      return apiRequest<BrewSummary[]>(`/api/brews${qs ? `?${qs}` : ""}`);
    },
  });

export const useBrew = (brewId: number) =>
  useQuery({
    queryKey: ["brew", brewId],
    queryFn: () => apiRequest<BrewDetail>(`/api/brews/${brewId}`),
    enabled: Number.isFinite(brewId) && brewId > 0,
  });

export const useCreateBrew = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<BrewDetail>("/api/brews", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brews"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
};

export const useUpdateBrew = (brewId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<BrewDetail>(`/api/brews/${brewId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(["brew", brewId], updated);
      qc.invalidateQueries({ queryKey: ["brews"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
};

export const useDeleteBrew = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<void>(`/api/brews/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brews"] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
  });
};

export const usePromoteBrewToRecipe = (brewId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<RecipeDetail>(`/api/brews/${brewId}/promote-to-recipe`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["brew", brewId] });
      qc.invalidateQueries({ queryKey: ["brews"] });
    },
  });
};

export const useDeductInventory = (brewId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<BrewDetail>(`/api/brews/${brewId}/deduct-inventory`, { method: "POST" }),
    onSuccess: (updated) => {
      qc.setQueryData(["brew", brewId], updated);
      qc.invalidateQueries({ queryKey: ["malts"] });
      qc.invalidateQueries({ queryKey: ["hops"] });
      qc.invalidateQueries({ queryKey: ["yeasts"] });
      qc.invalidateQueries({ queryKey: ["misc"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

export const useAddFermentationEntry = (brewId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      measured_at?: string;
      reading_type: "plato" | "brix" | "sg";
      raw_value: number;
      temp_c: number;
      notes?: string;
    }) =>
      apiRequest<BrewDetail>(`/api/brews/${brewId}/fermentation`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(["brew", brewId], updated);
      qc.invalidateQueries({ queryKey: ["brews"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

export const useDeleteFermentationEntry = (brewId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId: number) =>
      apiRequest<void>(`/api/brews/${brewId}/fermentation/${entryId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brew", brewId] });
      qc.invalidateQueries({ queryKey: ["brews"] });
    },
  });
};

// --- Recipe Import / Export, System Demo Data, Auth & Public QR Profile ---
export const useImportRecipe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<RecipeDetail>("/api/recipes/import", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

export const useLoadDemoData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ seeded: boolean; message: string }>("/api/system/demo-data/load", {
        method: "POST",
      }),
    onSuccess: () => qc.invalidateQueries(),
  });
};

export const useResetDemoData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ reset: boolean; message: string }>("/api/system/demo-data/reset", {
        method: "POST",
      }),
    onSuccess: () => qc.invalidateQueries(),
  });
};

export const useChangePassword = () =>
  useMutation({
    mutationFn: (payload: { current_password: string; new_password: string }) =>
      apiRequest<{ status: string; message: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });

export const useUsers = (enabled = true) =>
  useQuery({
    queryKey: ["auth-users"],
    queryFn: () => apiRequest<UserInfo[]>("/api/auth/users"),
    enabled,
  });

export const useCreateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      username: string;
      display_name: string;
      password: string;
      role: UserRole;
    }) =>
      apiRequest<UserInfo>("/api/auth/users", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["auth-users"] }),
  });
};

export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { display_name?: string; role?: UserRole; password?: string };
    }) =>
      apiRequest<UserInfo>(`/api/auth/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["auth-users"] }),
  });
};

export const useDeleteUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest<void>(`/api/auth/users/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["auth-users"] }),
  });
};

export const usePublicLanding = () =>
  useQuery({
    queryKey: ["public-landing"],
    queryFn: () =>
      apiRequest<PublicLanding>("/api/public/landing", {
        skipAuth: true,
      }),
    staleTime: 0,
  });

export const usePublicBeerProfile = (token: string | undefined, qrKey?: string) =>
  useQuery({
    queryKey: ["public-beer-profile", token, qrKey ?? ""],
    queryFn: () => {
      const qs = qrKey ? `?qr=${encodeURIComponent(qrKey)}` : "";
      return apiRequest<PublicBeerProfile>(
        `/api/public/brews/${encodeURIComponent(token ?? "")}${qs}`,
        { skipAuth: true }
      );
    },
    enabled: Boolean(token),
    retry: false,
  });

export const useVerifyPublicBeer = (token: string | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { qr_key?: string; challenge_answer?: string }) =>
      apiRequest<{ verified: boolean; method: string }>(
        `/api/public/brews/${encodeURIComponent(token ?? "")}/verify`,
        {
          method: "POST",
          body: JSON.stringify(payload),
          skipAuth: true,
        }
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["public-beer-profile", token] });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: ["public-beer-profile", token] });
    },
  });
};

export const useRatePublicBeer = (token: string | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      taster_name: string;
      appearance_score: number;
      aroma_score: number;
      taste_score: number;
      mouthfeel_score: number;
      overall_score: number;
      aroma_notes: string;
      notes: string;
      qr_key?: string;
      challenge_answer?: string;
    }) =>
      apiRequest<{
        status: string;
        message: string;
        rating_count: number;
        avg_overall_score: number | null;
      }>(`/api/public/brews/${encodeURIComponent(token ?? "")}/rate`, {
        method: "POST",
        body: JSON.stringify(payload),
        skipAuth: true,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["public-beer-profile", token] });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: ["public-beer-profile", token] });
    },
  });
};

export const usePublicTasting = (token: string | undefined) =>
  useQuery({
    queryKey: ["public-tasting", token],
    queryFn: () =>
      apiRequest<PublicTastingSession>(`/api/public/tastings/${encodeURIComponent(token ?? "")}`, {
        skipAuth: true,
      }),
    enabled: Boolean(token),
    retry: false,
  });

export const useSubmitPublicTasting = (token: string | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      sample_code: string;
      taster_name: string;
      appearance_score: number;
      aroma_score: number;
      taste_score: number;
      mouthfeel_score: number;
      overall_score: number;
      aroma_notes: string;
      off_flavors: string;
      notes: string;
    }) =>
      apiRequest<{ status: string; message: string; entry_id: number }>(
        `/api/public/tastings/${encodeURIComponent(token ?? "")}/entries`,
        {
          method: "POST",
          body: JSON.stringify(payload),
          skipAuth: true,
        }
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["public-tasting", token] });
    },
  });
};

// --- AppSettings (CRM & MCP Toggles, Setup Wizard) ---
export const useAppSettings = () =>
  useQuery({
    queryKey: ["app-settings"],
    queryFn: () => apiRequest<AppSettings>("/api/system/settings"),
    staleTime: 30_000,
  });

export const useUpdateAppSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<AppSettings>) =>
      apiRequest<AppSettings>("/api/system/settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(["app-settings"], updated);
      qc.invalidateQueries({ queryKey: ["public-landing"] });
    },
  });
};

// --- Open Brewery DB ---
export const useOpenBreweryDb = (checkRemote = false, enabled = true) =>
  useQuery({
    queryKey: ["openbrewerydb", checkRemote],
    queryFn: () =>
      apiRequest<OpenBreweryDbSubmission>(
        `/api/brewery/openbrewerydb?check_remote=${checkRemote ? "true" : "false"}`
      ),
    staleTime: 30_000,
    enabled,
  });

// --- Brew Calendar ---
export const useCalendar = () =>
  useQuery({
    queryKey: ["calendar"],
    queryFn: () => apiRequest<CalendarOverview>("/api/calendar"),
  });

export const useCalendarMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["calendar"] });
  return {
    create: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        apiRequest<CalendarEvent>("/api/calendar/events", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
        apiRequest<CalendarEvent>(`/api/calendar/events/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) =>
        apiRequest<void>(`/api/calendar/events/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
};

// --- Optional CRM & Orders ---
export const useCustomers = (enabled = true) =>
  useQuery({
    queryKey: ["customers"],
    queryFn: () => apiRequest<Customer[]>("/api/crm/customers"),
    enabled,
  });

export const useCustomerMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["customers"] });
    qc.invalidateQueries({ queryKey: ["orders"] });
  };
  return {
    create: useMutation({
      mutationFn: (payload: Partial<Customer>) =>
        apiRequest<Customer>("/api/crm/customers", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Partial<Customer> }) =>
        apiRequest<Customer>(`/api/crm/customers/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => apiRequest<void>(`/api/crm/customers/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
};

export const useOrders = (enabled = true) =>
  useQuery({
    queryKey: ["orders"],
    queryFn: () => apiRequest<Order[]>("/api/crm/orders"),
    enabled,
  });

export const useOrderMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["calendar"] });
  };
  return {
    create: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        apiRequest<Order>("/api/crm/orders", { method: "POST", body: JSON.stringify(payload) }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
        apiRequest<Order>(`/api/crm/orders/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => apiRequest<void>(`/api/crm/orders/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
};

// --- Tasting Reports (Blind & Open) ---
export const useTastings = () =>
  useQuery({
    queryKey: ["tastings"],
    queryFn: () => apiRequest<TastingSession[]>("/api/tastings"),
  });

export const useTastingMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["tastings"] });
  return {
    createSession: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        apiRequest<TastingSession>("/api/tastings", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    updateSession: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
        apiRequest<TastingSession>(`/api/tastings/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    deleteSession: useMutation({
      mutationFn: (id: number) => apiRequest<void>(`/api/tastings/${id}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
    addEntry: useMutation({
      mutationFn: ({ sessionId, payload }: { sessionId: number; payload: Record<string, unknown> }) =>
        apiRequest<TastingSession>(`/api/tastings/${sessionId}/entries`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      onSuccess: invalidate,
    }),
    deleteEntry: useMutation({
      mutationFn: ({ sessionId, entryId }: { sessionId: number; entryId: number }) =>
        apiRequest<void>(`/api/tastings/${sessionId}/entries/${entryId}`, { method: "DELETE" }),
      onSuccess: invalidate,
    }),
  };
};
