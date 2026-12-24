export type PlanId = "starter" | "growth" | "business" | "agency";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  monthlyPriceInr: number;
  maxBrands: number;
  maxSocialAccounts: number;
  monthlyAiCredits: number;
  storageQuotaGb: number;
  clientApprovalPortal: boolean;
  label: string;
}

/**
 * Pilot pricing hypotheses from the blueprint — configurable server-side.
 * Never trust prices or entitlements submitted by the browser.
 */
export const PLAN_CATALOG: Record<PlanId, PlanDefinition> = {
  starter: {
    id: "starter",
    name: "Starter",
    monthlyPriceInr: 499,
    maxBrands: 1,
    maxSocialAccounts: 3,
    monthlyAiCredits: 100,
    storageQuotaGb: 2,
    clientApprovalPortal: false,
    label: "Solo business",
  },
  growth: {
    id: "growth",
    name: "Growth",
    monthlyPriceInr: 999,
    maxBrands: 3,
    maxSocialAccounts: 8,
    monthlyAiCredits: 300,
    storageQuotaGb: 10,
    clientApprovalPortal: false,
    label: "Growing brand",
  },
  business: {
    id: "business",
    name: "Business",
    monthlyPriceInr: 1999,
    maxBrands: 6,
    maxSocialAccounts: 18,
    monthlyAiCredits: 750,
    storageQuotaGb: 25,
    clientApprovalPortal: true,
    label: "Multi-location team",
  },
  agency: {
    id: "agency",
    name: "Agency",
    monthlyPriceInr: 4999,
    maxBrands: 20,
    maxSocialAccounts: 60,
    monthlyAiCredits: 2500,
    storageQuotaGb: 100,
    clientApprovalPortal: true,
    label: "Agencies & studios",
  },
};

export function checkPlanLimit(params: {
  planId: PlanId;
  metric: "brands" | "socialAccounts" | "aiCredits";
  currentUsage: number;
  requestedDelta?: number;
}): { allowed: boolean; limit: number; remaining: number } {
  const plan = PLAN_CATALOG[params.planId];
  const limit =
    params.metric === "brands"
      ? plan.maxBrands
      : params.metric === "socialAccounts"
        ? plan.maxSocialAccounts
        : plan.monthlyAiCredits;
  const next = params.currentUsage + (params.requestedDelta ?? 1);
  return {
    allowed: next <= limit,
    limit,
    remaining: Math.max(0, limit - params.currentUsage),
  };
}
