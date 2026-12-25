import type { PlanTier } from './types';

export interface PlanDefinition {
  tier: PlanTier;
  nameAr: string;
  nameEn: string;
  monthlyPriceUsd: number | null;
  priceLabelAr: string;
  priceLabelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  limits: {
    workspaces: number;
    members: number;
    channels: number;
    monthlyContentItems: number;
    monthlyAiGenerations: number;
    storageMb: number;
    automationRunsPerMonth: number;
  };
  capabilities: {
    inbox: string;
    analytics: string;
    support: string;
  };
  zeroCostCompatible: boolean;
}

export function getConfigurablePlans(): PlanDefinition[] {
  const freeAiLimit = Number(process.env.MGHAL_FREE_AI_LIMIT ?? 60);
  const freeContentLimit = Number(process.env.MGHAL_FREE_CONTENT_LIMIT ?? 40);

  return [
    {
      tier: 'FREE',
      nameAr: 'الخطة المجانية (صفر ريال)',
      nameEn: 'Free (Zero Cost)',
      monthlyPriceUsd: 0,
      priceLabelAr: '0 ريال / شهرياً',
      priceLabelEn: '$0 / month',
      descriptionAr: 'مبنية بالكامل على البنية المجانية (Vercel Hobby + Neon Free + Gemini Free Tier + GitHub Actions).',
      descriptionEn: 'Built completely on free-tier infrastructure with sustainable quotas.',
      limits: {
        workspaces: 1,
        members: 2,
        channels: 5,
        monthlyContentItems: Number.isFinite(freeContentLimit) ? freeContentLimit : 40,
        monthlyAiGenerations: Number.isFinite(freeAiLimit) ? freeAiLimit : 60,
        storageMb: 250,
        automationRunsPerMonth: 150,
      },
      capabilities: {
        inbox: 'صندوق وارد موحد مع ردود يدوية واقتراحات ذكية بموافقة بشرية',
        analytics: 'تقارير أداء القنوات والمحتوى الأساسية',
        support: 'دعم مجتمعي وتوثيق ذاتي',
      },
      zeroCostCompatible: true,
    },
    {
      tier: 'CREATOR',
      nameAr: 'صانع المحتوى',
      nameEn: 'Creator',
      monthlyPriceUsd: 19,
      priceLabelAr: '19$ / شهرياً (اختياري لاحقاً)',
      priceLabelEn: '$19 / month',
      descriptionAr: 'لصناع المحتوى المستقلين الذين يحتاجون حصص توليد أكبر وجدولة متقدمة.',
      descriptionEn: 'For solo creators needing higher AI allowances and scheduling.',
      limits: {
        workspaces: 2,
        members: 3,
        channels: 8,
        monthlyContentItems: 200,
        monthlyAiGenerations: 400,
        storageMb: 2048,
        automationRunsPerMonth: 1000,
      },
      capabilities: {
        inbox: 'صندوق وارد كامل مع ردود محفوظة ووسوم',
        analytics: 'تحليلات متقدمة ومقارنة فترات زمنية',
        support: 'دعم عبر البريد الإلكتروني',
      },
      zeroCostCompatible: false,
    },
    {
      tier: 'BUSINESS',
      nameAr: 'الأعمال والمتاجر',
      nameEn: 'Business',
      monthlyPriceUsd: 49,
      priceLabelAr: '49$ / شهرياً (اختياري لاحقاً)',
      priceLabelEn: '$49 / month',
      descriptionAr: 'للشركات والمتاجر لإدارة المحتوى والعملاء المحتملين وفريق المبيعات.',
      descriptionEn: 'For businesses managing multi-channel marketing and CRM leads.',
      limits: {
        workspaces: 5,
        members: 10,
        channels: 20,
        monthlyContentItems: 1000,
        monthlyAiGenerations: 2000,
        storageMb: 10240,
        automationRunsPerMonth: 5000,
      },
      capabilities: {
        inbox: 'توزيع محادثات للفريق + ملاحظات داخلية + ربط CRM',
        analytics: 'تقارير الحملات والتحويلات القابلة للتصدير',
        support: 'دعم بأولوية خلال 24 ساعة',
      },
      zeroCostCompatible: false,
    },
    {
      tier: 'AGENCY',
      nameAr: 'الوكالات التسويقية',
      nameEn: 'Agency',
      monthlyPriceUsd: 129,
      priceLabelAr: '129$ / شهرياً (اختياري لاحقاً)',
      priceLabelEn: '$129 / month',
      descriptionAr: 'لوكالات التسويق لإدارة مساحات عمل متعددة لعملاء مستقلين وبوابات اعتماد.',
      descriptionEn: 'For marketing agencies managing isolated client workspaces.',
      limits: {
        workspaces: 25,
        members: 40,
        channels: 100,
        monthlyContentItems: 5000,
        monthlyAiGenerations: 10000,
        storageMb: 51200,
        automationRunsPerMonth: 25000,
      },
      capabilities: {
        inbox: 'إدارة محادثات متعددة العملاء مع صلاحيات RBAC دقيقة',
        analytics: 'تقارير عملاء مفصلة وسجل تدقيق كامل',
        support: 'دعم مخصص للوكالات',
      },
      zeroCostCompatible: false,
    },
    {
      tier: 'ENTERPRISE',
      nameAr: 'المؤسسات (مخصص)',
      nameEn: 'Enterprise / Custom',
      monthlyPriceUsd: null,
      priceLabelAr: 'تسعير مخصص',
      priceLabelEn: 'Custom pricing',
      descriptionAr: 'بنية مخصصة، استضافة ذاتية أو سحابية خاصة، واتفاقية مستوى خدمة.',
      descriptionEn: 'Custom deployment, dedicated quotas, and SLA.',
      limits: {
        workspaces: 999,
        members: 999,
        channels: 999,
        monthlyContentItems: 99999,
        monthlyAiGenerations: 99999,
        storageMb: 512000,
        automationRunsPerMonth: 250000,
      },
      capabilities: {
        inbox: 'تكاملات مخصصة وسياسات احتفاظ بالبيانات',
        analytics: 'تصدير خام وربط مستودعات بيانات',
        support: 'مهندس حساب مخصص',
      },
      zeroCostCompatible: false,
    },
  ];
}

export function getPlanByTier(tier: PlanTier): PlanDefinition {
  const plans = getConfigurablePlans();
  return plans.find((p) => p.tier === tier) ?? plans[0];
}
