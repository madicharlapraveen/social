import { z } from "zod";

export const OrgRoleSchema = z.enum([
  "owner",
  "admin",
  "manager",
  "creator",
  "analyst",
  "client_approver",
  "viewer",
]);
export type OrgRole = z.infer<typeof OrgRoleSchema>;

export const SaasTierRoleSchema = z.enum([
  "superadmin",
  "agency_admin",
  "digital_marketer",
  "client_admin",
  "staff_user",
]);
export type SaasTierRole = z.infer<typeof SaasTierRoleSchema>;

export const PermissionSchema = z.enum([
  "org:manage",
  "org:billing",
  "members:manage",
  "brands:manage",
  "brands:read",
  "accounts:connect",
  "posts:create",
  "posts:edit_any",
  "posts:approve",
  "posts:publish",
  "inbox:read",
  "inbox:reply",
  "automations:manage",
  "leads:manage",
  "analytics:read",
  "settings:read",
]);
export type Permission = z.infer<typeof PermissionSchema>;

export const ROLE_PERMISSIONS: Record<OrgRole, readonly Permission[]> = {
  owner: [
    "org:manage",
    "org:billing",
    "members:manage",
    "brands:manage",
    "brands:read",
    "accounts:connect",
    "posts:create",
    "posts:edit_any",
    "posts:approve",
    "posts:publish",
    "inbox:read",
    "inbox:reply",
    "automations:manage",
    "leads:manage",
    "analytics:read",
    "settings:read",
  ],
  admin: [
    "org:manage",
    "members:manage",
    "brands:manage",
    "brands:read",
    "accounts:connect",
    "posts:create",
    "posts:edit_any",
    "posts:approve",
    "posts:publish",
    "inbox:read",
    "inbox:reply",
    "automations:manage",
    "leads:manage",
    "analytics:read",
    "settings:read",
  ],
  manager: [
    "brands:read",
    "accounts:connect",
    "posts:create",
    "posts:edit_any",
    "posts:approve",
    "posts:publish",
    "inbox:read",
    "inbox:reply",
    "automations:manage",
    "leads:manage",
    "analytics:read",
    "settings:read",
  ],
  creator: ["brands:read", "posts:create", "inbox:read", "settings:read"],
  analyst: ["brands:read", "analytics:read", "settings:read"],
  client_approver: ["brands:read", "posts:approve", "analytics:read"],
  viewer: ["brands:read", "analytics:read"],
};

export interface SaasRoleDefinition {
  role: SaasTierRole;
  label: string;
  scope: string;
  summary: string;
  capabilities: {
    platformAdmin: boolean;
    manageOrganizations: boolean;
    assignRoles: boolean;
    manageBilling: boolean;
    connectChannels: boolean;
    configureAutomations: boolean;
    editAiKnowledge: boolean;
    approveReplies: boolean;
    replyInbox: boolean;
    manageLeads: boolean;
  };
}

/**
 * Authoritative 5-tier SaaS permission matrix for Social by Aispace
 * (WhatsApp + Instagram Automation & AI Auto-Reply).
 */
export const SAAS_ROLE_MATRIX: readonly SaasRoleDefinition[] = [
  {
    role: "superadmin",
    label: "Super Admin (Ai Space)",
    scope: "All organizations",
    summary: "Full platform control: tenants, plans, API health, role claims, and audited support.",
    capabilities: {
      platformAdmin: true,
      manageOrganizations: true,
      assignRoles: true,
      manageBilling: true,
      connectChannels: true,
      configureAutomations: true,
      editAiKnowledge: true,
      approveReplies: true,
      replyInbox: true,
      manageLeads: true,
    },
  },
  {
    role: "agency_admin",
    label: "Agency Admin",
    scope: "Own organization (all clients)",
    summary: "Creates client businesses, invites marketers, connects WhatsApp/IG, manages org billing.",
    capabilities: {
      platformAdmin: false,
      manageOrganizations: false,
      assignRoles: true,
      manageBilling: true,
      connectChannels: true,
      configureAutomations: true,
      editAiKnowledge: true,
      approveReplies: true,
      replyInbox: true,
      manageLeads: true,
    },
  },
  {
    role: "digital_marketer",
    label: "Digital Marketer",
    scope: "Assigned clients only",
    summary: "Builds keyword/AI rules, tunes Brand Facts, monitors inbox and leads for assigned brands.",
    capabilities: {
      platformAdmin: false,
      manageOrganizations: false,
      assignRoles: false,
      manageBilling: false,
      connectChannels: true,
      configureAutomations: true,
      editAiKnowledge: true,
      approveReplies: true,
      replyInbox: true,
      manageLeads: true,
    },
  },
  {
    role: "client_admin",
    label: "Client Admin (Owner)",
    scope: "Own business only",
    summary: "Approves AI replies, pauses/resumes automation, reviews WhatsApp/IG enquiries and leads.",
    capabilities: {
      platformAdmin: false,
      manageOrganizations: false,
      assignRoles: false,
      manageBilling: false,
      connectChannels: false,
      configureAutomations: false,
      editAiKnowledge: true,
      approveReplies: true,
      replyInbox: true,
      manageLeads: true,
    },
  },
  {
    role: "staff_user",
    label: "Staff / User",
    scope: "Assigned business only",
    summary: "Replies to WhatsApp & Instagram conversations, handles human escalations, updates leads.",
    capabilities: {
      platformAdmin: false,
      manageOrganizations: false,
      assignRoles: false,
      manageBilling: false,
      connectChannels: false,
      configureAutomations: false,
      editAiKnowledge: false,
      approveReplies: false,
      replyInbox: true,
      manageLeads: true,
    },
  },
] as const;

export function hasPermission(role: OrgRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function assertPermission(role: OrgRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(`Role "${role}" does not have permission "${permission}"`);
  }
}
