import type { WorkspaceRole } from './types';

export type Permission =
  | 'workspace:read'
  | 'workspace:update'
  | 'workspace:delete'
  | 'content:create'
  | 'content:edit'
  | 'content:approve'
  | 'content:publish'
  | 'content:delete'
  | 'inbox:read'
  | 'inbox:reply'
  | 'crm:manage'
  | 'campaigns:manage'
  | 'analytics:read'
  | 'agents:configure'
  | 'agents:run'
  | 'automation:manage'
  | 'brand:manage'
  | 'channels:manage'
  | 'team:manage'
  | 'billing:manage'
  | 'security:audit';

const ALL_PERMISSIONS: Permission[] = [
  'workspace:read',
  'workspace:update',
  'workspace:delete',
  'content:create',
  'content:edit',
  'content:approve',
  'content:publish',
  'content:delete',
  'inbox:read',
  'inbox:reply',
  'crm:manage',
  'campaigns:manage',
  'analytics:read',
  'agents:configure',
  'agents:run',
  'automation:manage',
  'brand:manage',
  'channels:manage',
  'team:manage',
  'billing:manage',
  'security:audit',
];

export const ROLE_PERMISSION_MATRIX: Record<WorkspaceRole, Permission[]> = {
  OWNER: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter((p) => p !== 'workspace:delete'),
  MANAGER: [
    'workspace:read',
    'content:create',
    'content:edit',
    'content:approve',
    'content:publish',
    'inbox:read',
    'inbox:reply',
    'crm:manage',
    'campaigns:manage',
    'analytics:read',
    'agents:run',
    'automation:manage',
    'brand:manage',
  ],
  EDITOR: [
    'workspace:read',
    'content:create',
    'content:edit',
    'analytics:read',
    'agents:run',
    'brand:manage',
  ],
  PUBLISHER: [
    'workspace:read',
    'content:create',
    'content:edit',
    'content:publish',
    'analytics:read',
  ],
  ANALYST: ['workspace:read', 'analytics:read'],
  SUPPORT_AGENT: ['workspace:read', 'inbox:read', 'inbox:reply', 'crm:manage'],
};

export function hasPermission(role: WorkspaceRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}

export function assertPermission(role: WorkspaceRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(`FORBIDDEN_PERMISSION:${role}:${permission}`);
  }
}

export function assertTenantScope(requestedWorkspaceId: string, resourceWorkspaceId: string): void {
  if (!requestedWorkspaceId || requestedWorkspaceId !== resourceWorkspaceId) {
    throw new Error('TENANT_ISOLATION_VIOLATION');
  }
}
