// lib/sourcing-api.ts — calls the Next.js Route Handlers from the client UI.
// In a client component, pass a token getter from Clerk:
//   const { getToken } = useAuth();
//   const api = makeSourcingApi(() => getToken());

const BASE = "/api/admin/sourcing";

export function makeSourcingApi(getToken: () => Promise<string | null>) {
  async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken();
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
    return res.json() as Promise<T>;
  }

  return {
    // platforms
    listPlatforms: () => req<any[]>("/platforms"),
    createPlatform: (b: unknown) => req("/platforms", { method: "POST", body: JSON.stringify(b) }),
    updatePlatform: (id: string, b: unknown) => req(`/platforms/${id}`, { method: "PUT", body: JSON.stringify(b) }),
    deletePlatform: (id: string) => req(`/platforms/${id}`, { method: "DELETE" }),
    // products
    listProducts: () => req<any[]>("/products"),
    createProduct: (b: unknown) => req("/products", { method: "POST", body: JSON.stringify(b) }),
    updateProduct: (id: string, b: unknown) => req(`/products/${id}`, { method: "PUT", body: JSON.stringify(b) }),
    deleteProduct: (id: string) => req(`/products/${id}`, { method: "DELETE" }),
    // demand (sold records)
    listDemand: () => req<{ records: any[]; platforms: any[] }>("/demand"),
    // settings + computed catalog
    getSettings: () => req<{ targetPct: number; targetBasis: "price" | "cost" }>("/settings"),
    saveSettings: (b: unknown) => req("/settings", { method: "PUT", body: JSON.stringify(b) }),
    catalog: (target?: number, basis?: "price" | "cost") =>
      req<{ targetPct: number; basis: string; rows: any[] }>(
        `/catalog${target != null ? `?target=${target}&basis=${basis ?? "price"}` : ""}`,
      ),
  };
}
