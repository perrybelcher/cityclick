import { ALL_CITIES } from '../data/catalog';
import { NAICS_25_DEFINITIONS } from '../config/naics';
import type { CityRecord } from './schema';
import { computeCityIndex, type CityClickScores } from './city-index';

export interface RankedCityRow {
  rank: number;
  city: CityRecord;
  scores: CityClickScores;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricValue: string;
}

export interface RankingHubDefinition {
  slug: string;
  title: string;
  shortTitle: string;
  category: 'Relocation & Taxes' | 'Affordability & Growth' | 'Business & Trade Opportunity' | 'Conventions & Infrastructure';
  metaDescription: string;
  directAnswer: string;
  metricHeader: string;
  secondaryHeader: string;
  sourceNote: string;
  rows: RankedCityRow[];
}

const fmtMoney = (n: number | null | undefined) =>
  n != null ? `$${Math.round(n).toLocaleString('en-US')}` : 'N/A';

let _cachedHubs: RankingHubDefinition[] | null = null;

export function getAllRankingHubs(): RankingHubDefinition[] {
  if (_cachedHubs) return _cachedHubs;

  const enriched = ALL_CITIES.map((city) => ({
    city,
    scores: computeCityIndex(city),
  }));

  const hubs: RankingHubDefinition[] = [];

  // 1. Lowest Property Tax Major Cities (Pop >= 100,000)
  {
    const list = enriched
      .filter((x) => x.city.demographics.population >= 100000 && x.city.housingAndTaxes?.effectivePropertyTaxRatePct != null && x.city.housingAndTaxes.effectivePropertyTaxRatePct > 0)
      .sort((a, b) => (a.city.housingAndTaxes!.effectivePropertyTaxRatePct! - b.city.housingAndTaxes!.effectivePropertyTaxRatePct!))
      .slice(0, 50);
    const top = list[0]!;
    hubs.push({
      slug: 'lowest-property-tax-major-cities',
      title: '50 Major US Cities With the Lowest Effective Property Tax Rates (2027)',
      shortTitle: 'Lowest Property Tax Major Cities',
      category: 'Relocation & Taxes',
      metaDescription: `We ranked 50 major US cities (100k+ pop) by verified Census ACS effective property tax rate. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()} at ${top.city.housingAndTaxes?.effectivePropertyTaxRatePct}%.`,
      directAnswer: `Among US cities with at least 100,000 residents, ${top.city.name}, ${top.city.stateName} has the lowest verified effective property tax rate at ${top.city.housingAndTaxes?.effectivePropertyTaxRatePct}% (median home value ${fmtMoney(top.city.housingAndTaxes?.medianHomeValue)}), computed directly from U.S. Census ACS 5-year tables B25103 and B25077.`,
      metricHeader: 'Effective Property Tax',
      secondaryHeader: 'Median Home Value',
      sourceNote: 'U.S. Census Bureau ACS 2023 5-Year Tables B25103 (median real estate taxes paid) ÷ B25077 (median home value).',
      rows: list.map((x, idx) => ({
        rank: idx + 1,
        city: x.city,
        scores: x.scores,
        primaryMetricLabel: 'Effective Property Tax',
        primaryMetricValue: `${x.city.housingAndTaxes?.effectivePropertyTaxRatePct}%`,
        secondaryMetricValue: fmtMoney(x.city.housingAndTaxes?.medianHomeValue),
      })),
    });
  }

  // 2. Lowest Property Tax Cities (All 1,501 Cities)
  {
    const list = enriched
      .filter((x) => x.city.housingAndTaxes?.effectivePropertyTaxRatePct != null && x.city.housingAndTaxes.effectivePropertyTaxRatePct > 0)
      .sort((a, b) => (a.city.housingAndTaxes!.effectivePropertyTaxRatePct! - b.city.housingAndTaxes!.effectivePropertyTaxRatePct!))
      .slice(0, 50);
    const top = list[0]!;
    hubs.push({
      slug: 'lowest-property-tax-cities',
      title: '50 US Cities With the Lowest Property Tax Rates Overall (2027 Data)',
      shortTitle: 'Lowest Property Tax Cities',
      category: 'Relocation & Taxes',
      metaDescription: `Explore the 50 US cities with the lowest verified effective property tax rates across 1,501 municipalities. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()} at ${top.city.housingAndTaxes?.effectivePropertyTaxRatePct}%.`,
      directAnswer: `Across all 1,501 US municipalities tracked by CityClick, ${top.city.name}, ${top.city.stateName} posts the lowest verified effective property tax rate at ${top.city.housingAndTaxes?.effectivePropertyTaxRatePct}%, with a median home value of ${fmtMoney(top.city.housingAndTaxes?.medianHomeValue)} and median household income of ${fmtMoney(top.city.demographics.medianHouseholdIncome)}.`,
      metricHeader: 'Effective Property Tax',
      secondaryHeader: 'Median Home Value',
      sourceNote: 'U.S. Census Bureau ACS 2023 5-Year Tables B25103 ÷ B25077 across 1,501 US municipalities.',
      rows: list.map((x, idx) => ({
        rank: idx + 1,
        city: x.city,
        scores: x.scores,
        primaryMetricLabel: 'Effective Property Tax',
        primaryMetricValue: `${x.city.housingAndTaxes?.effectivePropertyTaxRatePct}%`,
        secondaryMetricValue: fmtMoney(x.city.housingAndTaxes?.medianHomeValue),
      })),
    });
  }

  // 3. Best Cities for a $100,000 Salary (Lowest Housing + Tax Burden among Pop >= 75k)
  {
    const list = enriched
      .filter((x) => x.city.demographics.population >= 75000 && x.city.housingAndTaxes?.medianHomeValue != null && x.city.housingAndTaxes?.medianGrossRent != null)
      .sort((a, b) => {
        const costA = (a.city.housingAndTaxes!.medianGrossRent! * 12) + (a.city.housingAndTaxes!.medianHomeValue! * ((a.city.housingAndTaxes!.effectivePropertyTaxRatePct ?? 1.0) / 100));
        const costB = (b.city.housingAndTaxes!.medianGrossRent! * 12) + (b.city.housingAndTaxes!.medianHomeValue! * ((b.city.housingAndTaxes!.effectivePropertyTaxRatePct ?? 1.0) / 100));
        return costA - costB;
      })
      .slice(0, 50);
    const top = list[0]!;
    hubs.push({
      slug: 'best-cities-for-100k-salary',
      title: '50 Best US Cities Where a $100,000 Salary Goes Furthest (2027)',
      shortTitle: 'Best Cities for a $100k Salary',
      category: 'Affordability & Growth',
      metaDescription: `See which 50 US cities (75k+ pop) stretch a $100,000 salary furthest based on verified Census rent, home prices, and property tax. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()}.`,
      directAnswer: `A $100,000 household salary stretches furthest in ${top.city.name}, ${top.city.stateName}, where median gross rent is ${fmtMoney(top.city.housingAndTaxes?.medianGrossRent)}/mo (just ${(((top.city.housingAndTaxes?.medianGrossRent ?? 1000) * 12) / 1000).toFixed(1)}% of a $100k income) and median home values sit at ${fmtMoney(top.city.housingAndTaxes?.medianHomeValue)}.`,
      metricHeader: 'Median Gross Rent',
      secondaryHeader: 'Median Home Value',
      sourceNote: 'Computed from U.S. Census ACS 2023 median gross rent (B25064), median home value (B25077), and effective property tax.',
      rows: list.map((x, idx) => ({
        rank: idx + 1,
        city: x.city,
        scores: x.scores,
        primaryMetricLabel: 'Median Gross Rent',
        primaryMetricValue: `${fmtMoney(x.city.housingAndTaxes?.medianGrossRent)}/mo`,
        secondaryMetricValue: fmtMoney(x.city.housingAndTaxes?.medianHomeValue),
      })),
    });
  }

  // 4. Fastest Growing US Cities (2020-2023 Census SUB-EST)
  {
    const list = enriched
      .filter((x) => x.city.demographics.population >= 50000 && x.city.demographics.popChange2020to2023Pct != null)
      .sort((a, b) => (b.city.demographics.popChange2020to2023Pct! - a.city.demographics.popChange2020to2023Pct!))
      .slice(0, 50);
    const top = list[0]!;
    hubs.push({
      slug: 'fastest-growing-cities',
      title: '50 Fastest-Growing US Cities by Verified Census Population Gain (2027)',
      shortTitle: 'Fastest-Growing US Cities',
      category: 'Affordability & Growth',
      metaDescription: `Ranked 50 fastest-growing US cities (50k+ pop) using Census SUB-EST population data. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()} at +${top.city.demographics.popChange2020to2023Pct}%.`,
      directAnswer: `Based on U.S. Census Bureau SUB-EST municipal population estimates (April 2020 base to July 2023), ${top.city.name}, ${top.city.stateName} leads US cities above 50,000 residents with +${top.city.demographics.popChange2020to2023Pct}% population growth, reaching ${top.city.demographics.population.toLocaleString('en-US')} residents.`,
      metricHeader: '2020–2023 Growth',
      secondaryHeader: 'Total Population',
      sourceNote: 'U.S. Census Bureau Population Estimates Program (SUB-EST2023).',
      rows: list.map((x, idx) => ({
        rank: idx + 1,
        city: x.city,
        scores: x.scores,
        primaryMetricLabel: '2020–2023 Growth',
        primaryMetricValue: `+${x.city.demographics.popChange2020to2023Pct}%`,
        secondaryMetricValue: x.city.demographics.population.toLocaleString('en-US'),
      })),
    });
  }

  // 5. Highest CityClick Composite Score Cities (Pop >= 100k)
  {
    const list = enriched
      .filter((x) => x.city.demographics.population >= 100000)
      .sort((a, b) => b.scores.composite - a.scores.composite)
      .slice(0, 50);
    const top = list[0]!;
    hubs.push({
      slug: 'best-overall-cities-to-live-and-build',
      title: '50 Best Major US Cities by CityClick Composite Index (2027)',
      shortTitle: 'Top CityClick Composite Cities',
      category: 'Affordability & Growth',
      metaDescription: `See the top 50 major US cities ranked by the deterministic CityClick Composite Index combining affordability, small-business headroom, and civic infrastructure. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()}.`,
      directAnswer: `${top.city.name}, ${top.city.stateName} ranks #1 among major US cities on the 2027 CityClick Composite Index with a score of ${top.scores.composite}/100 (Grade ${top.scores.grade}), balancing housing affordability (${top.scores.affordability}/100), small-business headroom (${top.scores.businessHeadroom}/100), and civic infrastructure (${top.scores.infrastructure}/100).`,
      metricHeader: 'CityClick Score',
      secondaryHeader: 'Affordability / Business',
      sourceNote: 'CityClick Composite Index computed deterministically from Census ACS, ZBP, State DOR, OurAirports, CMS, and NREL datasets.',
      rows: list.map((x, idx) => ({
        rank: idx + 1,
        city: x.city,
        scores: x.scores,
        primaryMetricLabel: 'CityClick Score',
        primaryMetricValue: `${x.scores.composite}/100 (${x.scores.grade})`,
        secondaryMetricValue: `${x.scores.affordability} Aff · ${x.scores.businessHeadroom} Biz`,
      })),
    });
  }

  // 6. Best EV-Ready US Cities (DOE/NREL Public Charging Stations)
  {
    const list = enriched
      .filter((x) => (x.city.evInfrastructure?.totalStations ?? 0) > 0)
      .sort((a, b) => (b.city.evInfrastructure!.totalStations - a.city.evInfrastructure!.totalStations))
      .slice(0, 50);
    if (list.length > 0) {
      const top = list[0]!;
      hubs.push({
        slug: 'best-ev-ready-cities',
        title: '50 Most EV-Ready US Cities by Public Charging Infrastructure (2027)',
        shortTitle: 'Most EV-Ready US Cities',
        category: 'Conventions & Infrastructure',
        metaDescription: `Ranked 50 US cities by verified U.S. DOE/NREL public EV charging locations and DC fast-charging ports. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()} with ${top.city.evInfrastructure?.totalStations.toLocaleString('en-US')} locations.`,
        directAnswer: `According to U.S. Department of Energy / NREL Alternative Fuels Data Center records, ${top.city.name}, ${top.city.stateName} leads our verified EV infrastructure rankings with ${top.city.evInfrastructure?.totalStations.toLocaleString('en-US')} public charging sites and ${(top.city.evInfrastructure?.dcFastPorts ?? 0).toLocaleString('en-US')} DC fast-charging ports.`,
        metricHeader: 'Public EV Sites',
        secondaryHeader: 'DC Fast Ports',
        sourceNote: 'U.S. Department of Energy / National Renewable Energy Laboratory (NREL AFDC).',
        rows: list.map((x, idx) => ({
          rank: idx + 1,
          city: x.city,
          scores: x.scores,
          primaryMetricLabel: 'Public EV Sites',
          primaryMetricValue: `${x.city.evInfrastructure!.totalStations.toLocaleString('en-US')} sites`,
          secondaryMetricValue: `${(x.city.evInfrastructure?.dcFastPorts ?? 0).toLocaleString('en-US')} DC fast`,
        })),
      });
    }
  }

  // 7. Top Convention & Conference Cities (Conventions.com Enriched Cities)
  {
    const list = enriched
      .filter((x) => (x.city.conventionsAndHospitality?.venues?.length ?? 0) > 0)
      .sort((a, b) => b.city.demographics.population - a.city.demographics.population)
      .slice(0, 50);
    if (list.length > 0) {
      const top = list[0]!;
      hubs.push({
        slug: 'top-convention-and-conference-cities',
        title: '50 Top US Convention, Trade Show & Corporate Event Cities (2027)',
        shortTitle: 'Top US Convention Cities',
        category: 'Conventions & Infrastructure',
        metaDescription: `Compare 50 top US convention and conference cities with verified exhibit halls, HQ hotels, FY27 GSA per-diem caps, and 2026-2027 trade show calendars.`,
        directAnswer: `CityClick tracks verified convention campuses, HQ hotel room blocks, FY27 GSA federal per-diem caps, and 2026–2027 conference surge calendars across ${list.length} major US business travel hubs, led by ${top.city.name}, ${top.city.stateName} and top Tier-1 metro corridors.`,
        metricHeader: 'Verified Campuses',
        secondaryHeader: 'Hotel Tax / Inventory',
        sourceNote: 'Conventions.com Municipal CVB Intelligence & U.S. General Services Administration (GSA) FY2027 Per Diem Rates.',
        rows: list.map((x, idx) => ({
          rank: idx + 1,
          city: x.city,
          scores: x.scores,
          primaryMetricLabel: 'Verified Campuses',
          primaryMetricValue: `${x.city.conventionsAndHospitality?.venues?.length ?? 0} major venues`,
          secondaryMetricValue: x.city.conventionsAndHospitality?.spec?.hotelTaxSummary?.slice(0, 34) || x.city.conventionsAndHospitality?.spec?.campusesSummary?.slice(0, 34) || 'CVB Verified',
        })),
      });
    }
  }

  // 8. 25 Underserved NAICS Small-Business Opportunity Hubs
  for (const def of NAICS_25_DEFINITIONS) {
    const tradeSlug = def.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const list = enriched
      .filter((x) => x.city.demographics.population >= 50000)
      .map((x) => {
        const ind = (x.city.industries ?? []).find((i) => i.naicsCode === def.naicsCode);
        return ind ? { ...x, ind } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.ind.saturationIndex > 0)
      .sort((a, b) => a.ind.saturationIndex - b.ind.saturationIndex)
      .slice(0, 40);

    if (list.length >= 10) {
      const top = list[0]!;
      hubs.push({
        slug: `underserved-${tradeSlug}-markets`,
        title: `40 Most Underserved US Cities for ${def.label} (2027 ZBP Data)`,
        shortTitle: `Underserved ${def.label} Markets`,
        category: 'Business & Trade Opportunity',
        metaDescription: `Find the 40 most underserved US cities (50k+ pop) to open ${def.label} (NAICS ${def.naicsCode}) using Census ZBP saturation data. #1 is ${top.city.name}, ${top.city.stateCode.toUpperCase()}.`,
        directAnswer: `Using U.S. Census ZIP Code Business Patterns (NAICS ${def.naicsCode}), ${top.city.name}, ${top.city.stateName} shows the lowest competitive saturation for ${def.label} among US cities above 50,000 residents, with a Saturation Index of ${top.ind.saturationIndex}/100 (${top.ind.establishments} establishments, ${top.ind.per10kResidents} per 10k residents vs. the ${top.ind.usAvgPer10k} US benchmark).`,
        metricHeader: 'Saturation Index',
        secondaryHeader: 'Density vs. US Avg',
        sourceNote: `U.S. Census Bureau ZIP Code Business Patterns (ZBP) for NAICS ${def.naicsCode} (${def.label}). Lower saturation index indicates more market headroom.`,
        rows: list.map((x, idx) => ({
          rank: idx + 1,
          city: x.city,
          scores: x.scores,
          primaryMetricLabel: 'Saturation Index',
          primaryMetricValue: `${x.ind.saturationIndex} / 100`,
          secondaryMetricValue: `${x.ind.per10kResidents} vs ${x.ind.usAvgPer10k} / 10k`,
        })),
      });
    }
  }

  _cachedHubs = hubs;
  return hubs;
}

export function getRankingHubBySlug(slug: string): RankingHubDefinition | undefined {
  return getAllRankingHubs().find((h) => h.slug === slug);
}
