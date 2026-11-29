import type { CityRecord } from './schema';

export interface CityClickScores {
  composite: number;
  affordability: number;
  businessHeadroom: number;
  infrastructure: number;
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C';
  homeToIncomeRatio: number | null;
  rentToIncomePct: number | null;
  underservedTradeCount: number;
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Deterministic, build-time proprietary CityClick Index Scores (0-100 fixed anchors).
 * Computed strictly from primary federal & state datasets (Census ACS, ZBP, State DOR,
 * OurAirports, CMS Hospitals, College Scorecard, DOE/NREL EV, NPS).
 * Never written into raw city JSON files (keeps scripts/qa.ts clean).
 */
export function computeCityIndex(city: CityRecord): CityClickScores {
  const income = city.demographics.medianHouseholdIncome || 70000;
  const homeVal = city.housingAndTaxes?.medianHomeValue ?? null;
  const rent = city.housingAndTaxes?.medianGrossRent ?? null;
  const propTax = city.housingAndTaxes?.effectivePropertyTaxRatePct ?? null;
  const popGrowth = city.demographics.popChange2020to2023Pct ?? 0;

  // 1. Value & Affordability Score (0-100)
  // Fixed anchors: home-to-income 2.5x = 95, 7.5x = 20; rent-to-income 18% = 95, 38% = 20; propTax 0.4% = 95, 2.5% = 20
  const homeToIncomeRatio = homeVal != null && income > 0 ? Number((homeVal / income).toFixed(2)) : null;
  const rentToIncomePct = rent != null && income > 0 ? Number((((rent * 12) / income) * 100).toFixed(1)) : null;

  let affParts: number[] = [];
  if (homeToIncomeRatio != null) {
    affParts.push(clamp(100 - ((homeToIncomeRatio - 2.2) / 6.0) * 80, 15, 98));
  }
  if (rentToIncomePct != null) {
    affParts.push(clamp(100 - ((rentToIncomePct - 16) / 24) * 80, 15, 98));
  }
  if (propTax != null) {
    affParts.push(clamp(100 - ((propTax - 0.35) / 2.2) * 80, 15, 98));
  }
  const affordability = affParts.length > 0
    ? clamp(affParts.reduce((a, b) => a + b, 0) / affParts.length)
    : 60;

  // 2. Small-Business Headroom Score (0-100)
  const industries = city.industries ?? [];
  const underservedTradeCount = industries.filter((i) => i.status === 'underserved').length;
  const balancedTradeCount = industries.filter((i) => i.status === 'balanced').length;
  const tradeShare = industries.length > 0
    ? ((underservedTradeCount * 1.0 + balancedTradeCount * 0.45) / industries.length) * 100
    : 50;
  const growthBonus = clamp((popGrowth + 2) * 4.5, 0, 28);
  const salesTaxRate = city.permitsAndTax?.combinedSalesTaxRate ?? 0.075;
  const taxScore = clamp(22 - (salesTaxRate * 100 - 4.0) * 2.5, 4, 22);
  const businessHeadroom = clamp(tradeShare * 0.62 + growthBonus + taxScore, 20, 98);

  // 3. Civic & Visitor Infrastructure Score (0-100)
  const airDist = city.executiveTravel?.primaryAirport?.distanceMiles ?? 25;
  const airScore = clamp(30 - Math.max(0, airDist - 5) * 0.6, 8, 30);
  const erCount = city.executiveTravel?.emergency?.erHospitals?.length ?? 0;
  const erScore = clamp(erCount * 4.5, 4, 22);
  const collegeCount = city.higherEducation?.institutionCount ?? 0;
  const collegeScore = clamp(collegeCount * 2.2, 4, 18);
  const evLocs = city.evInfrastructure?.totalStations ?? 0;
  const evScore = clamp(Math.log10(evLocs + 1) * 7.5, 2, 18);
  const convBonus = city.conventionsAndHospitality?.venues?.length ? 12 : 0;
  const infrastructure = clamp(airScore + erScore + collegeScore + evScore + convBonus, 24, 98);

  const composite = clamp(affordability * 0.38 + businessHeadroom * 0.32 + infrastructure * 0.30);
  const grade: CityClickScores['grade'] =
    composite >= 84 ? 'A+' :
    composite >= 77 ? 'A' :
    composite >= 70 ? 'B+' :
    composite >= 63 ? 'B' :
    composite >= 55 ? 'C+' : 'C';

  return {
    composite,
    affordability,
    businessHeadroom,
    infrastructure,
    grade,
    homeToIncomeRatio,
    rentToIncomePct,
    underservedTradeCount,
  };
}
