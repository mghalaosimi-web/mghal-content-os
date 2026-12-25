import { secureJsonResponse } from '@/lib/security/api-guard';
import { getConfigurablePlans } from '@/modules/saas/plans';

export async function GET() {
  return secureJsonResponse({
    success: true,
    currencyNote: 'الخطة المجانية مفعّلة افتراضياً بتكلفة 0 ريال/دولار شهرياً.',
    plans: getConfigurablePlans(),
  });
}
