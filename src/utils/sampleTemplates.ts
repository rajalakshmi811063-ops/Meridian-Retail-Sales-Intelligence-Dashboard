import * as XLSX from 'xlsx';

function generateSampleData() {
  const stores = [
    { store_id: 'STR-101', store_name: 'Manhattan Flagship', region: 'Northeast', city: 'New York', store_format: 'Flagship' },
    { store_id: 'STR-102', store_name: 'Boston Newbury', region: 'Northeast', city: 'Boston', store_format: 'High Street' },
    { store_id: 'STR-103', store_name: 'Philadelphia Center', region: 'Northeast', city: 'Philadelphia', store_format: 'Mall' },
    { store_id: 'STR-201', store_name: 'Chicago Magnificent Mile', region: 'Midwest', city: 'Chicago', store_format: 'Flagship' },
    { store_id: 'STR-202', store_name: 'Minneapolis Galleria', region: 'Midwest', city: 'Minneapolis', store_format: 'Mall' },
    { store_id: 'STR-203', store_name: 'Columbus Easton', region: 'Midwest', city: 'Columbus', store_format: 'Lifestyle Center' },
    { store_id: 'STR-301', store_name: 'Austin Domain', region: 'South', city: 'Austin', store_format: 'Lifestyle Center' },
    { store_id: 'STR-302', store_name: 'Dallas NorthPark', region: 'South', city: 'Dallas', store_format: 'Mall' },
    { store_id: 'STR-303', store_name: 'Atlanta Buckhead', region: 'South', city: 'Atlanta', store_format: 'High Street' },
    { store_id: 'STR-401', store_name: 'San Francisco Union Sq', region: 'West', city: 'San Francisco', store_format: 'Flagship' },
    { store_id: 'STR-402', store_name: 'Seattle Bellevue', region: 'West', city: 'Seattle', store_format: 'Mall' },
    { store_id: 'STR-403', store_name: 'Denver Cherry Creek', region: 'West', city: 'Denver', store_format: 'Outlet' },
  ];

  const weeks = [
    '2026-W36',
    '2026-W37',
    '2026-W38',
    '2026-W39',
    '2026-W40',
    '2026-W41',
    '2026-W42',
    '2026-W43',
  ];

  const categories = [
    { name: 'Outerwear & Coats', baseSales: 18500, returnRate: 0.088, discountRate: 0.095, stockoutBase: 16.5 },
    { name: 'Footwear', baseSales: 15200, returnRate: 0.096, discountRate: 0.075, stockoutBase: 19.2 },
    { name: 'Denim & Casual', baseSales: 14100, returnRate: 0.052, discountRate: 0.11, stockoutBase: 7.4 },
    { name: 'Activewear', baseSales: 12800, returnRate: 0.039, discountRate: 0.082, stockoutBase: 11.8 },
    { name: 'Accessories', baseSales: 7900, returnRate: 0.024, discountRate: 0.064, stockoutBase: 4.1 },
  ];

  const regionMultiplier: Record<string, number> = {
    Northeast: 1.14,
    West: 1.07,
    South: 0.96,
    Midwest: 0.88,
  };

  const formatMultiplier: Record<string, number> = {
    Flagship: 1.32,
    'High Street': 1.04,
    'Lifestyle Center': 0.98,
    Mall: 0.91,
    Outlet: 0.82,
  };

  // Deterministic pseudo-random helper so generated demo files are consistent
  const hash = (s: number) => {
    const x = Math.sin(s * 9301 + 49297) * 233280;
    return x - Math.floor(x);
  };

  const weeklySalesRows: Record<string, string | number>[] = [];
  let seed = 1;

  weeks.forEach((week, wIdx) => {
    const seasonalLift = 1 + wIdx * 0.025 + (wIdx === 6 ? 0.08 : 0);
    stores.forEach((store) => {
      categories.forEach((cat) => {
        seed++;
        const noise = 0.88 + hash(seed) * 0.26;
        const rMult = regionMultiplier[store.region] ?? 1;
        const fMult = formatMultiplier[store.store_format] ?? 1;

        const targetSales = Math.round(cat.baseSales * rMult * fMult * seasonalLift);
        const performanceFactor =
          store.region === 'Midwest'
            ? 0.84 + hash(seed + 11) * 0.16
            : store.region === 'Northeast'
              ? 1.02 + hash(seed + 17) * 0.18
              : 0.92 + hash(seed + 23) * 0.2;

        const netSales = Math.round(targetSales * performanceFactor * (0.95 + noise * 0.08));
        const discRate = Math.max(0.02, cat.discountRate * (0.8 + hash(seed + 31) * 0.45));
        const retRate = Math.max(0.01, cat.returnRate * (0.75 + hash(seed + 41) * 0.5));
        const grossSales = Math.round(netSales / Math.max(0.5, 1 - discRate - retRate));
        const discounts = Math.round(grossSales * discRate);
        const returns = Math.round(grossSales * retRate);
        const avgTicket = cat.name === 'Accessories' ? 48 : cat.name === 'Outerwear & Coats' ? 142 : 96;
        const transactions = Math.max(12, Math.round(netSales / (avgTicket * (0.9 + hash(seed + 53) * 0.22))));
        const stockoutRatePct = Number(
          Math.max(1, Math.min(35, cat.stockoutBase * (0.65 + hash(seed + 67) * 0.85))).toFixed(1)
        );

        weeklySalesRows.push({
          week,
          store_id: store.store_id,
          category: cat.name,
          gross_sales: grossSales,
          discounts,
          returns,
          net_sales: netSales,
          target_sales: targetSales,
          transactions,
          stockout_rate_pct: stockoutRatePct,
        });
      });
    });
  });

  return { stores, weeklySalesRows };
}

export function createSampleExcelFiles(): {
  weeklySalesFile: File;
  storeMasterFile: File;
} {
  const { stores, weeklySalesRows } = generateSampleData();

  const salesWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(salesWb, XLSX.utils.json_to_sheet(weeklySalesRows), 'Weekly_Sales');
  const salesBuf = XLSX.write(salesWb, { bookType: 'xlsx', type: 'array' });

  const storeWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(storeWb, XLSX.utils.json_to_sheet(stores), 'Store_Master');
  const storeBuf = XLSX.write(storeWb, { bookType: 'xlsx', type: 'array' });

  const weeklySalesFile = new File([salesBuf], 'retail_weekly_sales.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const storeMasterFile = new File([storeBuf], 'store_master.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  return { weeklySalesFile, storeMasterFile };
}

export function downloadSampleExcelTemplates(): void {
  const { weeklySalesFile, storeMasterFile } = createSampleExcelFiles();

  const downloadFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  downloadFile(weeklySalesFile);
  setTimeout(() => downloadFile(storeMasterFile), 250);
}
