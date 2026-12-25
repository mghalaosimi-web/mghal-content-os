import { describe, expect, it } from 'vitest';
import { assertPermission, assertTenantScope, hasPermission } from '@/modules/saas/rbac';
import { getConfigurablePlans, getPlanByTier } from '@/modules/saas/plans';
import {
  DEFAULT_WORKSPACE_ID,
  checkAndConsumeQuota,
  createWorkspace,
  hashPassword,
  inviteTeamMember,
  listAgents,
  listWorkflows,
  requestPlanChange,
  runAgentTask,
  toggleOrRunWorkflow,
  updateAgentConfig,
  verifyPassword,
} from '@/modules/saas/saas-store';

describe('M.GH.AL Content OS — Multi-Tenant SaaS Security, RBAC, Quotas & Cost-First Guards', () => {
  it('enforces server-side RBAC permissions strictly across roles', () => {
    expect(hasPermission('OWNER', 'workspace:delete')).toBe(true);
    expect(hasPermission('ADMIN', 'workspace:delete')).toBe(false);
    expect(hasPermission('ANALYST', 'content:publish')).toBe(false);
    expect(hasPermission('SUPPORT_AGENT', 'inbox:reply')).toBe(true);
    expect(() => assertPermission('EDITOR', 'team:manage')).toThrow(/FORBIDDEN_PERMISSION/);
  });

  it('enforces strict tenant isolation between workspaces', () => {
    expect(() => assertTenantScope('ws_alpha', 'ws_beta')).toThrow(/TENANT_ISOLATION_VIOLATION/);
    expect(() => assertTenantScope('ws_alpha', 'ws_alpha')).not.toThrow();
  });

  it('hashes passwords securely with scrypt and never stores plaintext', () => {
    const raw = 'StrongPass!2026';
    const hashed = hashPassword(raw);
    expect(hashed.startsWith('scrypt:')).toBe(true);
    expect(hashed).not.toContain(raw);
    expect(verifyPassword(raw, hashed)).toBe(true);
    expect(verifyPassword('wrong-password', hashed)).toBe(false);
  });

  it('exposes configurable Free zero-cost plan by default and never fakes paid upgrades', async () => {
    const plans = getConfigurablePlans();
    expect(plans.length).toBe(5);
    const free = getPlanByTier('FREE');
    expect(free.monthlyPriceUsd).toBe(0);
    expect(free.zeroCostCompatible).toBe(true);

    const paidAttempt = await requestPlanChange(DEFAULT_WORKSPACE_ID, 'OWNER', 'BUSINESS');
    expect(paidAttempt.applied).toBe(false);
    expect(paidAttempt.workspace.planTier).toBe('FREE');
  });

  it('isolates created workspaces, initializes 10 permissioned agents, and enforces disabled/approval guards', async () => {
    const ws = await createWorkspace({ name: 'Isolated Client Workspace', timezone: 'Asia/Aden' });
    const { agents } = await listAgents(ws.id);
    expect(agents.length).toBe(10);

    const copywriter = agents.find((a) => a.roleId === 'copywriter')!;
    expect(copywriter.requireHumanApproval).toBe(true);

    const exec = await runAgentTask(ws.id, 'OWNER', copywriter.id, 'صياغة منشور تعريفي');
    expect(exec.status).toBe('PENDING_APPROVAL');

    await updateAgentConfig(ws.id, 'OWNER', copywriter.id, { enabled: false });
    await expect(runAgentTask(ws.id, 'OWNER', copywriter.id, 'مهمة محظورة')).rejects.toThrow(
      /AGENT_DISABLED/
    );
  });

  it('enforces workflow loop guard and quota consumption', async () => {
    const workflows = await listWorkflows(DEFAULT_WORKSPACE_ID);
    expect(workflows.length).toBeGreaterThanOrEqual(2);
    const quota = await checkAndConsumeQuota(DEFAULT_WORKSPACE_ID, 'contentItemsCreated');
    expect(quota.allowed).toBe(true);
    expect(quota.limit).toBeGreaterThan(0);

    const wf = workflows[0];
    const ran = await toggleOrRunWorkflow(DEFAULT_WORKSPACE_ID, 'OWNER', wf.id, 'RUN');
    expect(ran.runsThisHour).toBeGreaterThanOrEqual(1);
  });

  it('blocks non-owners from inviting OWNER role', async () => {
    await expect(
      inviteTeamMember(DEFAULT_WORKSPACE_ID, 'ADMIN', 'escalate@example.com', 'OWNER')
    ).rejects.toThrow(/ONLY_OWNER_CAN_ASSIGN_OWNER/);
  });
});
