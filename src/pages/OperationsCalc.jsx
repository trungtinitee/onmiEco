import { useState } from 'react';
import {
  AlertTriangle,
  Beaker,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FlaskConical,
  Gauge,
  Info,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import {
  NumberField,
  StatusBanner,
  ViewModeToggle,
} from '../components/CalcPrimitives';
import EquipmentSelector from '../components/EquipmentSelector';
import { useProjectState } from '../hooks/useProjectState';

const OPS_EQUIPMENT_LABELS = {
  nutrient: 'Hệ thống Châm Dinh dưỡng (N, P)',
  carbon: 'Hệ thống Châm Carbon (Mật rỉ/Methanol)',
  alkalinity: 'Hệ thống Châm Hóa chất Bù Kiềm',
  mbr_clean: 'Hệ thống Rửa màng MBR (MC/RC)',
  dosing_pump: 'Hệ thống Bơm Định lượng Hóa chất',
};

const OPS_TABS = [
  { id: 'nutrient', label: 'Dinh dưỡng (100:5:1)', icon: FlaskConical },
  { id: 'carbon', label: 'Carbon khử Nitơ', icon: Beaker },
  { id: 'alkalinity', label: 'Bù Kiềm Nitrat hóa (7,14)', icon: Droplets },
  { id: 'mbr_clean', label: 'Rửa màng MBR (MC/RC)', icon: Sparkles },
  { id: 'dosing_pump', label: 'Bơm Định lượng', icon: Gauge },
];

const ALK_CHEMICALS = {
  nahco3: {
    id: 'nahco3',
    name: 'Baking Soda (NaHCO₃)',
    shortName: 'NaHCO₃',
    ratio: 1.68,
    defaultPurity: 99,
    isSolid: true,
    tone: 'emerald',
    note: 'An toàn nhất, tự đệm pH quanh mức 8.3, không gây sốc pH bể sinh học.',
  },
  na2co3: {
    id: 'na2co3',
    name: 'Soda công nghiệp (Na₂CO₃)',
    shortName: 'Na₂CO₃',
    ratio: 1.06,
    defaultPurity: 99,
    isSolid: true,
    tone: 'sky',
    note: 'Tiết kiệm lượng hóa chất hơn Baking Soda, cần khuấy tan hoàn toàn trước khi châm.',
  },
  naoh_solid: {
    id: 'naoh_solid',
    name: 'Xút vảy (NaOH rắn)',
    shortName: 'NaOH rắn',
    ratio: 0.8,
    defaultPurity: 99,
    isSolid: true,
    tone: 'amber',
    note: 'Cảnh báo: Xút làm tăng pH rất nhanh, nên châm bằng bơm định lượng kết hợp kiểm soát pH liên tục.',
  },
  naoh_liquid: {
    id: 'naoh_liquid',
    name: 'Xút lỏng (NaOH dung dịch)',
    shortName: 'NaOH lỏng',
    ratio: 0.8,
    defaultPurity: 32,
    isSolid: false,
    tone: 'amber',
    note: 'Cảnh báo: Xút làm tăng pH rất nhanh, nên châm bằng bơm định lượng kết hợp kiểm soát pH liên tục.',
  },
  caoh2: {
    id: 'caoh2',
    name: 'Vôi tôi (Ca(OH)₂)',
    shortName: 'Ca(OH)₂',
    ratio: 0.74,
    defaultPurity: 90,
    isSolid: true,
    tone: 'amber',
    note: 'Chi phí thấp nhưng dễ đóng cặn và nghẹt đường ống/bơm định lượng, cần khuấy liên tục trong bồn pha.',
  },
};

const ALK_CHEMICAL_LIST = Object.values(ALK_CHEMICALS);

export default function OperationsCalc() {
  const { hydraulics, bioQuality } = useAppContext();
  const [activeTab, setActiveTab] = useState('nutrient');
  const [mbrViewMode, setMbrViewMode] = useState('table');

  // --- TAB 1: DINH DƯỠNG (BOD:N:P = 100:5:1) ---
  const [nutrient, setNutrient] = useProjectState('ops_nutrient', {
    bodMgL: 400,
    nAvailMgL: 5,
    pAvailMgL: 0.5,
    pSource: 'DAP', // DAP | H3PO4
    tankVolL: 1000, // bồn pha hóa chất (Lít)
  });

  // --- TAB 2: CARBON BÙ KHỬ NITƠ ---
  const [carbon, setCarbon] = useProjectState('ops_carbon', {
    no3InMgL: 35,
    no3OutMgL: 7,
    bodAvailAnoxicMgL: 40, // BOD sẵn có tham gia khử NO3 ở Anoxic
    sourceType: 'Molasses', // Molasses | Acetic99 | Acetic50 | Methanol
  });

  // --- TAB 3: HÓA CHẤT BÙ KIỀM NITRAT HÓA ---
  const [alk, setAlk] = useProjectState('ops_alk', {
    useStep4Nh4: true,
    nh4InMgL: bioQuality.nh4In,
    nh4OutMgL: bioQuality.nh4Out,
    alkInMgL: 120,
    alkTargetOutMgL: 70,
    hasAnoxicCredit: bioQuality.hasAnoxic,
    no3DenitMgL: bioQuality.no3DenitrifiedMgL,
    chemType: 'nahco3',
    purityPct: 99,
  });

  // --- TAB 4: RỬA MÀNG MBR (MC & RC) ---
  const [mbr, setMbr] = useProjectState('ops_mbr', {
    membraneAreaM2: 500,
    mcSpecVolLM2: 2.5, // L dung dịch / m2 màng cho rửa bảo trì MC
    mcJavenPpm: 400, // chuẩn 300 - 500 ppm
    rcSpecVolLM2: 4.0, // L dung dịch / m2 màng cho rửa phục hồi RC
    rcJavenPpm: 2000, // chuẩn 1000 - 3000 ppm
    acidType: 'Acid Citric', // Acid Citric | Acid Oxalic
    rcAcidPpm: 1500, // chuẩn 1000 - 2000 ppm
    javenPct: 10, // NaOCl thương phẩm 10% (hoặc 12%)
    javenDensity: 1.15, // kg/L
  });

  // --- TAB 5: TÍNH LƯU LƯỢNG BƠM ĐỊNH LƯỢNG ---
  const designQAvgM3h = Number(hydraulics?.qAvgM3h ?? hydraulics?.qHour ?? 0);
  const initialDosingQ =
    Number.isFinite(designQAvgM3h) && designQAvgM3h > 0
      ? Number(designQAvgM3h.toFixed(2))
      : 10;
  const [dosingPump, setDosingPump] = useProjectState('ops_dosingPump', {
    qWaterM3h: initialDosingQ,
    dosageMgL: 50,
    chemMassKg: 25,
    tankVolL: 500,
    purityPct: 100,
    pumpMaxLh: 20,
  });

  const qDay = hydraulics.qDay;

  // === CALCULATIONS: 1. DINH DƯỠNG (100:5:1) ===
  const bodLoadKgDay = (qDay * Math.max(0, nutrient.bodMgL)) / 1000;
  const nReqKgDay = bodLoadKgDay * 0.05;
  const pReqKgDay = bodLoadKgDay * 0.01;
  const nAvailKgDay = (qDay * Math.max(0, nutrient.nAvailMgL)) / 1000;
  const pAvailKgDay = (qDay * Math.max(0, nutrient.pAvailMgL)) / 1000;

  const pDeficitKgDay = Math.max(0, pReqKgDay - pAvailKgDay);
  // DAP ((NH4)2HPO4): 20.1% P, 18% N; H3PO4 85%: 26.86% P, density 1.685 kg/L
  const dapKgDay = nutrient.pSource === 'DAP' ? pDeficitKgDay / 0.201 : 0;
  const h3po4KgDay =
    nutrient.pSource === 'H3PO4' ? pDeficitKgDay / 0.2686 : 0;
  const h3po4LitersDay = h3po4KgDay / 1.685;
  const nFromDapKgDay = dapKgDay * 0.18;

  const nDeficitKgDay = Math.max(0, nReqKgDay - nAvailKgDay - nFromDapKgDay);
  // Ure CO(NH2)2: 46% N nguyên chất
  const ureKgDay = nDeficitKgDay / 0.46;
  const totalSolidChemKgDay = ureKgDay + dapKgDay;
  // Gợi ý lưu lượng bơm định lượng nếu pha vào bồn tankVolL
  const dosingFlowLh = nutrient.tankVolL / 24;

  // === CALCULATIONS: 2. CARBON KHỬ NITƠ ===
  const deltaNo3MgL = Math.max(0, carbon.no3InMgL - carbon.no3OutMgL);
  const no3RemovedKgDay = (qDay * deltaNo3MgL) / 1000;
  // Nhu cầu COD cho khử Nitrat: 4.0 kg COD / kg NO3-N
  const codNeededTotalKgDay = 4.0 * no3RemovedKgDay;
  // COD từ BOD sẵn có ở Anoxic (BOD5 * 1.5)
  const codAvailKgDay = (qDay * Math.max(0, carbon.bodAvailAnoxicMgL) * 1.5) / 1000;
  const codDeficitKgDay = Math.max(0, codNeededTotalKgDay - codAvailKgDay);

  const carbonProps =
    carbon.sourceType === 'Molasses'
      ? {
          name: 'Mật rỉ đường (Molasses)',
          codPerKg: 0.8, // 800 g COD/kg
          density: 1.35,
          unitNote: '800 g COD/kg · tỷ trọng 1,35 kg/L',
        }
      : carbon.sourceType === 'Acetic99'
      ? {
          name: 'Acid Acetic 99% (CH₃COOH)',
          codPerKg: 1.056, // 1.067 * 0.99
          density: 1.05,
          unitNote: '1.056 g COD/kg · tỷ trọng 1,05 kg/L',
        }
      : carbon.sourceType === 'Acetic50'
      ? {
          name: 'Acid Acetic 50%',
          codPerKg: 0.533,
          density: 1.06,
          unitNote: '533 g COD/kg · tỷ trọng 1,06 kg/L',
        }
      : {
          name: 'Methanol 99% (CH₃OH)',
          codPerKg: 1.485,
          density: 0.79,
          unitNote: '1.485 g COD/kg · tỷ trọng 0,79 kg/L',
        };

  const carbonMassKgDay = codDeficitKgDay / carbonProps.codPerKg;
  const carbonLitersDay = carbonMassKgDay / carbonProps.density;
  const carbonLitersHour = carbonLitersDay / 24;

  // === CALCULATIONS: 3. HÓA CHẤT BÙ KIỀM NITRAT HÓA ===
  const activeNh4In = alk.useStep4Nh4 ? bioQuality.nh4In : alk.nh4InMgL;
  const activeNh4Out = alk.useStep4Nh4 ? bioQuality.nh4Out : alk.nh4OutMgL;
  const deltaNh4MgL = Math.max(0, activeNh4In - activeNh4Out);
  const nh4RemovedKgDay = (qDay * deltaNh4MgL) / 1000;

  // Tiêu thụ 7.14 g kiềm CaCO3 / g N-NH4+
  const alkConsumedMgL = 7.14 * deltaNh4MgL;
  const alkConsumedKgDay = 7.14 * nh4RemovedKgDay;

  // Hoàn lại 3.57 g kiềm CaCO3 / g NO3-N nếu có Anoxic
  const effNo3DenitMgL = alk.hasAnoxicCredit
    ? Math.min(deltaNh4MgL, Math.max(0, alk.no3DenitMgL))
    : 0;
  const alkRecoveredMgL = 3.57 * effNo3DenitMgL;
  const alkRecoveredKgDay = (qDay * alkRecoveredMgL) / 1000;

  const alkRemainMgL = alk.alkInMgL - alkConsumedMgL + alkRecoveredMgL;
  const alkNeedMgL = Math.max(0, alk.alkTargetOutMgL - alkRemainMgL);
  const alkDeficitKgDay = (qDay * alkNeedMgL) / 1000;

  // Hóa chất bù kiềm đang chọn (tương thích ngược với state cũ không có chemType/purityPct)
  const alkChemKey = ALK_CHEMICALS[alk.chemType] ? alk.chemType : 'nahco3';
  const selectedChem = ALK_CHEMICALS[alkChemKey];
  const rawAlkPurity =
    alk.purityPct !== undefined && alk.purityPct !== null
      ? Number(alk.purityPct)
      : selectedChem.defaultPurity;
  const alkPurityPct = Number.isFinite(rawAlkPurity)
    ? Math.max(0, Math.min(100, rawAlkPurity))
    : selectedChem.defaultPurity;
  const alkChemRatioActual =
    alkPurityPct > 0 ? selectedChem.ratio / (alkPurityPct / 100) : 0;
  const chemDosageMgL =
    alkPurityPct > 0
      ? (alkNeedMgL * selectedChem.ratio) / (alkPurityPct / 100)
      : 0;
  const chemKgDay = (chemDosageMgL * qDay) / 1000;
  const chemKgHour = chemKgDay / 24;
  const chemBags25Kg = chemKgDay / 25;
  const isAlkSafeWithoutDose = alkRemainMgL >= alk.alkTargetOutMgL;

  // === CALCULATIONS: 4. RỬA MÀNG MBR (MC & RC) ===
  const areaM2 = Math.max(0, Number(mbr.membraneAreaM2) || 0);
  const mcTotalVolL = areaM2 * Math.max(0, mbr.mcSpecVolLM2);
  const rcTotalVolL = areaM2 * Math.max(0, mbr.rcSpecVolLM2);

  // Nồng độ Javen thương phẩm (mg/L = % * 10000 * tỷ trọng)
  const safeJavenPct = Math.max(0, Number(mbr.javenPct) || 0);
  const safeJavenDensity = Math.max(0.5, Number(mbr.javenDensity) || 1.15);
  const javenMgPerL = (safeJavenPct / 100) * safeJavenDensity * 1_000_000;
  const mcJavenLiters =
    javenMgPerL > 0 ? (mcTotalVolL * mbr.mcJavenPpm) / javenMgPerL : 0;
  const mcCleanWaterLiters = Math.max(0, mcTotalVolL - mcJavenLiters);

  const rcJavenLiters =
    javenMgPerL > 0 ? (rcTotalVolL * mbr.rcJavenPpm) / javenMgPerL : 0;
  const rcCleanWaterJavenL = Math.max(0, rcTotalVolL - rcJavenLiters);

  // Acid Citric / Oxalic (dạng bột tinh khiết 99%): kg = V(L) * ppm / (10^6 * 0.99)
  const rcAcidKg = (rcTotalVolL * mbr.rcAcidPpm) / (1_000_000 * 0.99);

  const isMcPpmOk = mbr.mcJavenPpm >= 300 && mbr.mcJavenPpm <= 500;
  const isRcJavenOk = mbr.rcJavenPpm >= 1000 && mbr.rcJavenPpm <= 3000;
  const isRcAcidOk = mbr.rcAcidPpm >= 1000 && mbr.rcAcidPpm <= 2000;
  const isMbrAllOk = areaM2 > 0 && isMcPpmOk && isRcJavenOk && isRcAcidOk;

  // === CALCULATIONS: 5. TÍNH LƯU LƯỢNG BƠM ĐỊNH LƯỢNG ===
  const dpQWaterM3h = Math.max(0, Number(dosingPump.qWaterM3h) || 0);
  const dpDosageMgL = Math.max(0, Number(dosingPump.dosageMgL) || 0);
  const dpChemMassKg = Math.max(0, Number(dosingPump.chemMassKg) || 0);
  const dpTankVolL = Math.max(0, Number(dosingPump.tankVolL) || 0);
  const dpPurityPct = Math.min(
    100,
    Math.max(0, Number(dosingPump.purityPct) || 0)
  );
  const dpPumpMaxLh = Math.max(0, Number(dosingPump.pumpMaxLh) || 0);

  const dpPureMassG = dpChemMassKg * 1000 * (dpPurityPct / 100);
  const dpTankConcGL = dpTankVolL > 0 ? dpPureMassG / dpTankVolL : 0;
  const dpTankConcPct = dpTankConcGL / 10;
  const dpReqPureGh = dpQWaterM3h * dpDosageMgL;
  const dpPumpFlowLh = dpTankConcGL > 0 ? dpReqPureGh / dpTankConcGL : 0;
  const dpPumpFlowMlMin = (dpPumpFlowLh * 1000) / 60;
  const dpTankDurationH = dpPumpFlowLh > 0 ? dpTankVolL / dpPumpFlowLh : 0;
  const dpStrokePct = dpPumpMaxLh > 0 ? (dpPumpFlowLh / dpPumpMaxLh) * 100 : 0;

  const dpStrokeStatus =
    dpStrokePct > 100
      ? 'over'
      : dpStrokePct > 0 && dpStrokePct < 15
      ? 'low'
      : dpStrokePct >= 15 && dpStrokePct <= 100
      ? 'optimal'
      : 'idle';

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 text-balance">
            Sổ Tay Vận Hành Di Động & Pha Chế Hóa Chất
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Tra cứu nhanh định lượng Ure/DAP/H₃PO₄, Mật rỉ/Acid Acetic, Hóa chất
            bù kiềm (NaHCO₃/Na₂CO₃/NaOH/Vôi) và bảng pha chế lít dung dịch rửa
            màng MBR (MC/RC) ngay tại hiện trường.
          </p>
        </div>

        <div className="rounded-xl bg-slate-800 border border-slate-700/80 px-4 py-3 shrink-0 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900 print:break-inside-avoid">
          <div className="text-xs text-slate-400">
            Lưu lượng trạm (globalQ)
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
            {qDay.toLocaleString('vi-VN')} m³/ngày
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {hydraulics.qHour.toFixed(1)} m³/giờ
          </div>
        </div>
      </section>

      {/* 4 Tabs */}
      <div
        role="tablist"
        aria-label="Hạng mục vận hành hóa chất"
        className="print:hidden flex items-center gap-2 overflow-x-auto pb-1"
      >
        {OPS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isActive
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'bg-slate-800 text-slate-300 border border-slate-700/80 hover:bg-slate-700 hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0 pointer-events-none" />
              <span className="pointer-events-none">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DINH DƯỠNG (BOD:N:P = 100:5:1) */}
      {activeTab === 'nutrient' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính Dinh dưỡng Sinh học (Tỷ lệ chuẩn BOD : N : P = 100 :
                  5 : 1)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tải lượng BOD = {bodLoadKgDay.toFixed(1)} kg/ngày ⇒ Nhu cầu N ={' '}
                  {nReqKgDay.toFixed(2)} kg/ng · P = {pReqKgDay.toFixed(2)} kg/ng
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                Ure 46%N · {nutrient.pSource === 'DAP' ? 'DAP (18N-46P₂O₅)' : 'H₃PO₄ 85%'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <NumberField
                id="nut-bod"
                label="BOD₅ nước thải vào bể sinh học"
                unit="mg/L"
                value={nutrient.bodMgL}
                min={20}
                max={5000}
                step={20}
                onChange={(v) => setNutrient((p) => ({ ...p, bodMgL: v }))}
                helperText="Gợi ý: Tỷ lệ dinh dưỡng chuẩn BOD : N : P = 100 : 5 : 1"
              />
              <NumberField
                id="nut-navail"
                label="Nitơ tổng sẵn có trong nước thải"
                unit="mg/L"
                value={nutrient.nAvailMgL}
                min={0}
                max={500}
                step={1}
                onChange={(v) => setNutrient((p) => ({ ...p, nAvailMgL: v }))}
                helperText="Gợi ý: Định mức N = 5% BOD₅ (BOD : N : P = 100 : 5 : 1)"
              />
              <NumberField
                id="nut-pavail"
                label="Photpho sẵn có trong nước thải"
                unit="mg/L"
                value={nutrient.pAvailMgL}
                min={0}
                max={100}
                step={0.5}
                onChange={(v) => setNutrient((p) => ({ ...p, pAvailMgL: v }))}
                helperText="Gợi ý: Định mức P = 1% BOD₅ (BOD : N : P = 100 : 5 : 1)"
              />

              <div>
                <label
                  htmlFor="nut-psrc"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Hóa chất cấp Photpho
                </label>
                <select
                  id="nut-psrc"
                  value={nutrient.pSource}
                  onChange={(e) =>
                    setNutrient((p) => ({ ...p, pSource: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="DAP">
                    Phân DAP — (NH₄)₂HPO₄ (20,1% P + 18% N)
                  </option>
                  <option value="H3PO4">
                    Axit Photphoric H₃PO₄ 85% (Lỏng, 26,9% P)
                  </option>
                </select>
              </div>

              <NumberField
                id="nut-tank"
                label="Thể tích bồn pha hóa chất ngày"
                unit="Lít"
                value={nutrient.tankVolL}
                min={100}
                max={10000}
                step={100}
                onChange={(v) => setNutrient((p) => ({ ...p, tankVolL: v }))}
              />
            </div>

            <StatusBanner
              ok={qDay > 0}
              summaryLabel="Thông số pha chế"
              titleOk={`ĐỊNH LƯỢNG NGÀY: URE ${ureKgDay.toFixed(2)} kg + ${
                nutrient.pSource === 'DAP'
                  ? `DAP ${dapKgDay.toFixed(2)} kg`
                  : `H₃PO₄ 85% ${h3po4LitersDay.toFixed(2)} Lít`
              }`}
              titleFail="CHƯA CÓ LƯU LƯỢNG ĐỂ TÍNH DINH DƯỠNG"
              message={
                nutrient.pSource === 'DAP'
                  ? `Cân ${dapKgDay.toFixed(2)} kg DAP (đã tự bổ sung ${nFromDapKgDay.toFixed(2)} kg N) và ${ureKgDay.toFixed(2)} kg Ure hòa tan vào bồn ${nutrient.tankVolL} Lít nước, chạy bơm định lượng ${dosingFlowLh.toFixed(1)} L/giờ.`
                  : `Đong ${h3po4LitersDay.toFixed(2)} Lít H₃PO₄ 85% (${h3po4KgDay.toFixed(2)} kg) và cân ${ureKgDay.toFixed(2)} kg Ure hòa vào bồn ${nutrient.tankVolL} Lít, bơm định lượng ${dosingFlowLh.toFixed(1)} L/giờ.`
              }
              summaryRight={`Ure ${ureKgDay.toFixed(1)} kg/ng`}
            />

            <SummaryTable
              headers={['Hạng mục hóa chất', 'Lượng thiếu hụt', 'Khối lượng / Thể tích ngày', 'Ghi chú pha bồn']}
              rows={[
                [
                  'Ure công nghiệp (CO(NH₂)₂ — 46% N)',
                  `${nDeficitKgDay.toFixed(2)} kg N/ng`,
                  `${ureKgDay.toFixed(2)} kg/ngày (${(ureKgDay / 24).toFixed(2)} kg/h)`,
                  'Đã trừ phần N có sẵn từ nước thải & DAP',
                ],
                nutrient.pSource === 'DAP'
                  ? [
                      'Phân DAP ((NH₄)₂HPO₄ — 20,1% P, 18% N)',
                      `${pDeficitKgDay.toFixed(2)} kg P/ng`,
                      `${dapKgDay.toFixed(2)} kg/ngày (${(dapKgDay / 24).toFixed(2)} kg/h)`,
                      `Đóng góp thêm ${nFromDapKgDay.toFixed(2)} kg N/ngày`,
                    ]
                  : [
                      'Axit Photphoric H₃PO₄ 85% (26,9% P)',
                      `${pDeficitKgDay.toFixed(2)} kg P/ng`,
                      `${h3po4LitersDay.toFixed(2)} Lít/ngày (${h3po4KgDay.toFixed(2)} kg)`,
                      'Châm trực tiếp hoặc pha loãng chống ăn mòn',
                    ],
                [
                  'Tổng hóa chất rắn pha bồn / Bơm định lượng',
                  `Bồn ${nutrient.tankVolL} Lít`,
                  `${totalSolidChemKgDay.toFixed(2)} kg/ngày`,
                  `Lưu lượng bơm = ${dosingFlowLh.toFixed(1)} Lít/giờ`,
                ],
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 2: CARBON BÙ KHỬ NITƠ */}
      {activeTab === 'carbon' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính Nguồn Carbon Ngoài (Mật rỉ / Acid Acetic) bù khử Nitơ
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Khử {no3RemovedKgDay.toFixed(1)} kg NO₃⁻-N/ngày cần tổng{' '}
                  {codNeededTotalKgDay.toFixed(1)} kg COD/ngày (tỷ lệ 4,0 kg
                  COD/kg NO₃⁻-N).
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                COD cần bù = {codDeficitKgDay.toFixed(1)} kg/ngày
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <NumberField
                id="cb-no3in"
                label="N-NO₃⁻ vào bể Anoxic"
                unit="mg/L"
                value={carbon.no3InMgL}
                min={0}
                max={300}
                step={1}
                onChange={(v) => setCarbon((p) => ({ ...p, no3InMgL: v }))}
              />
              <NumberField
                id="cb-no3out"
                label="N-NO₃⁻ mục tiêu đầu ra"
                unit="mg/L"
                value={carbon.no3OutMgL}
                min={0}
                max={100}
                step={1}
                onChange={(v) => setCarbon((p) => ({ ...p, no3OutMgL: v }))}
              />
              <NumberField
                id="cb-bod"
                label="BOD₅ sẵn có vào Anoxic"
                unit="mg/L"
                value={carbon.bodAvailAnoxicMgL}
                min={0}
                max={1000}
                step={5}
                onChange={(v) =>
                  setCarbon((p) => ({ ...p, bodAvailAnoxicMgL: v }))
                }
              />
              <div>
                <label
                  htmlFor="cb-src"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Loại nguồn Carbon bổ sung
                </label>
                <select
                  id="cb-src"
                  value={carbon.sourceType}
                  onChange={(e) =>
                    setCarbon((p) => ({ ...p, sourceType: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="Molasses">
                    Mật rỉ đường (Molasses — 800 g COD/kg)
                  </option>
                  <option value="Acetic99">
                    Acid Acetic 99% (CH₃COOH)
                  </option>
                  <option value="Acetic50">
                    Acid Acetic 50% (Pha sẵn)
                  </option>
                  <option value="Methanol">Methanol 99% (CH₃OH)</option>
                </select>
              </div>
            </div>

            <StatusBanner
              ok={qDay > 0}
              summaryLabel="Thông số pha chế"
              titleOk={`CHÂM ${carbonProps.name.toUpperCase()}: ${carbonMassKgDay.toFixed(1)} kg/ngày (${carbonLitersDay.toFixed(1)} Lít/ngày)`}
              titleFail="CHƯA CÓ LƯU LƯỢNG ĐỂ TÍNH NGUỒN CARBON"
              message={`Lượng COD thiếu hụt cho quá trình khử Nitrat = ${codDeficitKgDay.toFixed(1)} kg COD/ngày. Cài đặt bơm định lượng ${carbonProps.name} ở mức ${carbonLitersHour.toFixed(2)} Lít/giờ (${carbonMassKgDay.toFixed(1)} kg/ngày).`}
              summaryRight={`${carbonLitersDay.toFixed(1)} L/ng (${carbonLitersHour.toFixed(2)} L/h)`}
            />

            <SummaryTable
              headers={['Thông số tính toán', 'Giá trị quy đổi', 'Định mức / Đặc tính', 'Ghi chú vận hành']}
              rows={[
                [
                  'Lượng N-NO₃⁻ cần khử tại Anoxic',
                  `${no3RemovedKgDay.toFixed(2)} kg N/ngày`,
                  `ΔNO₃⁻ = ${deltaNo3MgL.toFixed(1)} mg/L`,
                  'Định mức chuẩn 4,0 kg COD / kg NO₃⁻-N',
                ],
                [
                  'COD tổng yêu cầu / COD sẵn có',
                  `${codNeededTotalKgDay.toFixed(1)} / ${codAvailKgDay.toFixed(1)} kg COD/ng`,
                  `Thiếu hụt = ${codDeficitKgDay.toFixed(1)} kg COD/ng`,
                  'COD sẵn có = 1,5 × BOD₅ vào Anoxic',
                ],
                [
                  `Lượng ${carbonProps.name} cần châm`,
                  `${carbonMassKgDay.toFixed(2)} kg/ng · ${carbonLitersDay.toFixed(2)} Lít/ng`,
                  carbonProps.unitNote,
                  `Chỉnh bơm định lượng = ${carbonLitersHour.toFixed(2)} Lít/giờ`,
                ],
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 3: HÓA CHẤT BÙ KIỀM NITRAT HÓA */}
      {activeTab === 'alkalinity' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính Hóa chất Bù Kiềm Nitrat hóa (7,14 g kiềm / g NH₄⁺)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kiểm tra tụt độ kiềm cuối bể Aerotank và định lượng hóa chất bù
                  kiềm ({selectedChem.name}) giữ pH ổn định 7,0–7,5.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alk.useStep4Nh4}
                  onChange={(e) =>
                    setAlk((p) => ({ ...p, useStep4Nh4: e.target.checked }))
                  }
                  className="h-4 w-4 accent-emerald-500 rounded"
                />
                <span>
                  Lấy ΔNH₄⁺ từ Bước 4 ({bioQuality.nh4In}→{bioQuality.nh4Out}{' '}
                  mg/L)
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <NumberField
                id="alk-nh4in"
                label="N-NH₄⁺ đầu vào"
                unit="mg/L"
                value={activeNh4In}
                min={0}
                max={500}
                step={1}
                disabled={alk.useStep4Nh4}
                onChange={(v) => setAlk((p) => ({ ...p, nh4InMgL: v }))}
              />
              <NumberField
                id="alk-nh4out"
                label="N-NH₄⁺ đầu ra"
                unit="mg/L"
                value={activeNh4Out}
                min={0}
                max={100}
                step={0.5}
                disabled={alk.useStep4Nh4}
                onChange={(v) => setAlk((p) => ({ ...p, nh4OutMgL: v }))}
              />
              <NumberField
                id="alk-in"
                label="Độ kiềm nước thải đầu vào"
                unit="mg CaCO₃/L"
                value={alk.alkInMgL}
                min={0}
                max={1000}
                step={10}
                onChange={(v) => setAlk((p) => ({ ...p, alkInMgL: v }))}
              />
              <NumberField
                id="alk-target"
                label="Độ kiềm dư cần giữ ở đầu ra"
                unit="mg CaCO₃/L"
                value={alk.alkTargetOutMgL}
                min={40}
                max={200}
                step={10}
                onChange={(v) => setAlk((p) => ({ ...p, alkTargetOutMgL: v }))}
              />

              <div>
                <label
                  htmlFor="alk-chem-type"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Loại hóa chất bù kiềm
                </label>
                <select
                  id="alk-chem-type"
                  value={alkChemKey}
                  onChange={(e) => {
                    const nextChem =
                      ALK_CHEMICALS[e.target.value] || ALK_CHEMICALS.nahco3;
                    setAlk((p) => ({
                      ...p,
                      chemType: nextChem.id,
                      purityPct: nextChem.defaultPurity,
                    }));
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {ALK_CHEMICAL_LIST.map((chem) => (
                    <option key={chem.id} value={chem.id}>
                      {chem.name} — {chem.ratio.toFixed(2).replace('.', ',')} g/g
                      CaCO₃ (mặc định {chem.defaultPurity}%)
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-400">
                  Hệ số nguyên chất: {selectedChem.ratio.toFixed(2).replace('.', ',')}{' '}
                  g {selectedChem.shortName} / g CaCO₃
                </p>
              </div>

              <NumberField
                id="alk-purity"
                label="Nồng độ / Độ tinh khiết thương phẩm"
                unit="%"
                value={alkPurityPct}
                min={1}
                max={100}
                step={1}
                onChange={(v) => setAlk((p) => ({ ...p, purityPct: v }))}
                helperText={`Mặc định ${selectedChem.defaultPurity}% — có thể nhập tay (VD: Xút lỏng 45%, Vôi 85%)`}
              />

              <div className="flex items-end">
                <label className="w-full min-h-[44px] inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alk.hasAnoxicCredit}
                    onChange={(e) =>
                      setAlk((p) => ({
                        ...p,
                        hasAnoxicCredit: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-emerald-500 rounded"
                  />
                  <span>Có bể Anoxic hoàn kiềm (+3,57 g/g NO₃⁻)</span>
                </label>
              </div>

              {alk.hasAnoxicCredit && (
                <NumberField
                  id="alk-no3"
                  label="Lượng N-NO₃⁻ khử ở Anoxic"
                  unit="mg/L"
                  value={alk.no3DenitMgL}
                  min={0}
                  max={200}
                  step={1}
                  onChange={(v) => setAlk((p) => ({ ...p, no3DenitMgL: v }))}
                />
              )}
            </div>

            <StatusBanner
              ok={isAlkSafeWithoutDose}
              summaryLabel="Thông số pha chế"
              titleOk="ĐỘ KIỀM TỰ NHIÊN ĐỦ CHO NITRAT HÓA"
              titleFail={
                alkPurityPct <= 0
                  ? 'ĐỘ TINH KHIẾT HÓA CHẤT PHẢI LỚN HƠN 0%'
                  : `CẢNH BÁO THIẾU KIỀM — CẦN CHÂM ${chemKgDay.toFixed(1)} kg ${selectedChem.shortName} (${alkPurityPct}%)/ngày`
              }
              message={
                isAlkSafeWithoutDose
                  ? `Độ kiềm dự kiến còn lại = ${alkRemainMgL.toFixed(1)} mg CaCO₃/L (≥ ngưỡng giữ ${alk.alkTargetOutMgL} mg/L). Không cần châm thêm ${selectedChem.name}.`
                  : alkPurityPct <= 0
                  ? 'Vui lòng nhập nồng độ / độ tinh khiết thương phẩm lớn hơn 0% để tính định lượng hóa chất bù kiềm.'
                  : `Nitrat hóa tiêu thụ ${alkConsumedMgL.toFixed(1)} mg CaCO₃/L làm kiềm còn lại tụt xuống ${alkRemainMgL.toFixed(1)} mg/L (< ${alk.alkTargetOutMgL} mg/L). Cần bổ sung ${chemDosageMgL.toFixed(1)} mg/L ${selectedChem.name} ${alkPurityPct}% — tương đương ${chemKgDay.toFixed(1)} kg/ngày (${chemKgHour.toFixed(2)} kg/giờ${selectedChem.isSolid ? `, ~${chemBags25Kg.toFixed(1)} bao 25 kg/ngày` : ''}) để tránh tụt pH!`
              }
              summaryRight={
                isAlkSafeWithoutDose
                  ? `Dư ${alkRemainMgL.toFixed(0)} mg/L`
                  : alkPurityPct <= 0
                  ? 'Kiểm tra %'
                  : `${chemKgDay.toFixed(1)} kg ${selectedChem.shortName}/ng`
              }
            />

            {/* Lưu ý vận hành động theo loại hóa chất bù kiềm */}
            <div
              className={`rounded-xl border px-4 py-3 flex items-start gap-3 text-xs sm:text-sm leading-relaxed print:bg-transparent print:border-gray-400 print:text-gray-900 print:break-inside-avoid ${
                selectedChem.tone === 'amber'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : selectedChem.tone === 'sky'
                  ? 'border-sky-500/30 bg-sky-500/15 text-sky-200'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {selectedChem.tone === 'amber' ? (
                <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400 shrink-0 mt-0.5 print:text-gray-900" />
              ) : (
                <Info
                  className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 mt-0.5 print:text-gray-900 ${
                    selectedChem.tone === 'sky'
                      ? 'text-sky-400'
                      : 'text-emerald-400'
                  }`}
                />
              )}
              <div className="min-w-0 flex-1">
                <span className="font-semibold">
                  Lưu ý vận hành ({selectedChem.name}):{' '}
                </span>
                <span>{selectedChem.note}</span>
              </div>
            </div>

            <SummaryTable
              headers={[
                'Hạng mục cân bằng kiềm',
                'Nồng độ / Định mức',
                'Khối lượng ngày',
                'Ghi chú hóa học',
              ]}
              rows={[
                [
                  'Kiềm tiêu thụ do Nitrat hóa (7,14 × ΔNH₄⁺)',
                  `−${alkConsumedMgL.toFixed(1)} mg CaCO₃/L`,
                  `${alkConsumedKgDay.toFixed(1)} kg CaCO₃/ng`,
                  `ΔNH₄⁺ = ${deltaNh4MgL.toFixed(1)} mg/L (${nh4RemovedKgDay.toFixed(1)} kg N/ng)`,
                ],
                [
                  'Kiềm hoàn lại từ bể Anoxic (3,57 × ΔNO₃⁻)',
                  `+${alkRecoveredMgL.toFixed(1)} mg CaCO₃/L`,
                  `${alkRecoveredKgDay.toFixed(1)} kg CaCO₃/ng`,
                  alk.hasAnoxicCredit ? 'Đang tính hoàn kiềm' : 'Không có Anoxic',
                ],
                [
                  'Kiềm còn lại nếu không châm / Thiếu hụt cần bù',
                  `${alkRemainMgL.toFixed(1)} / Thiếu ${alkNeedMgL.toFixed(1)} mg CaCO₃/L`,
                  `${alkDeficitKgDay.toFixed(1)} kg CaCO₃/ng`,
                  `Mục tiêu đầu ra ≥ ${alk.alkTargetOutMgL} mg/L`,
                ],
                [
                  `Lượng ${selectedChem.name} (${alkPurityPct}%) cần châm`,
                  `${chemDosageMgL.toFixed(1)} mg/L (${alkChemRatioActual.toFixed(2)} kg/kg CaCO₃)`,
                  `${chemKgDay.toFixed(2)} kg/ng (${chemKgHour.toFixed(2)} kg/h)`,
                  selectedChem.isSolid
                    ? `Tương đương ${chemBags25Kg.toFixed(1)} bao (25 kg/bao)/ngày`
                    : `Dung dịch thương phẩm ${alkPurityPct}% (hệ số nguyên chất ${selectedChem.ratio.toFixed(2)})`,
                ],
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 4: RỬA MÀNG MBR (MC & RC) */}
      {activeTab === 'mbr_clean' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Thông số Màng MBR & Nồng độ Rửa bảo trì (MC) / Rửa phục hồi
                  (RC)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Rửa bảo trì MC: Javen 300–500 ppm · Rửa phục hồi RC: Javen
                  1.000–3.000 ppm + Acid Citric/Oxalic 1.000–2.000 ppm.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                V_pha MC = {mcTotalVolL.toFixed(0)} L · V_pha RC ={' '}
                {rcTotalVolL.toFixed(0)} L
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <NumberField
                id="mbr-area"
                label="Tổng diện tích màng MBR cần rửa"
                unit="m²"
                value={mbr.membraneAreaM2}
                min={10}
                max={20000}
                step={50}
                onChange={(v) => setMbr((p) => ({ ...p, membraneAreaM2: v }))}
              />

              <NumberField
                id="mbr-javen-pct"
                label="Nồng độ Javen gốc (NaOCl)"
                unit="%"
                value={mbr.javenPct}
                min={5}
                max={15}
                step={1}
                onChange={(v) => setMbr((p) => ({ ...p, javenPct: v }))}
              />

              <NumberField
                id="mbr-mc-vol"
                label="Định mức dung dịch rửa MC"
                unit="L/m²"
                value={mbr.mcSpecVolLM2}
                min={1.0}
                max={5.0}
                step={0.5}
                onChange={(v) => setMbr((p) => ({ ...p, mcSpecVolLM2: v }))}
              />

              <NumberField
                id="mbr-mc-ppm"
                label="Javen rửa MC (300–500 ppm)"
                unit="ppm"
                value={mbr.mcJavenPpm}
                min={100}
                max={1000}
                step={50}
                onChange={(v) => setMbr((p) => ({ ...p, mcJavenPpm: v }))}
                helperText="Gợi ý: Javen MC = 300 – 500 ppm"
              />

              <NumberField
                id="mbr-rc-vol"
                label="Định mức dung dịch rửa RC"
                unit="L/m²"
                value={mbr.rcSpecVolLM2}
                min={2.0}
                max={8.0}
                step={0.5}
                onChange={(v) => setMbr((p) => ({ ...p, rcSpecVolLM2: v }))}
              />

              <NumberField
                id="mbr-rc-javen"
                label="Javen rửa RC (1.000–3.000 ppm)"
                unit="ppm"
                value={mbr.rcJavenPpm}
                min={500}
                max={5000}
                step={100}
                onChange={(v) => setMbr((p) => ({ ...p, rcJavenPpm: v }))}
                helperText="Gợi ý: Javen RC = 1.000 – 3.000 ppm"
              />

              <div>
                <label
                  htmlFor="mbr-acid-type"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Loại Axit rửa vô cơ (RC)
                </label>
                <select
                  id="mbr-acid-type"
                  value={mbr.acidType}
                  onChange={(e) =>
                    setMbr((p) => ({ ...p, acidType: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="Acid Citric">Acid Citric (Bột 99%)</option>
                  <option value="Acid Oxalic">Acid Oxalic (Bột 99%)</option>
                </select>
              </div>

              <NumberField
                id="mbr-rc-acid"
                label={`${mbr.acidType} (1.000–2.000 ppm)`}
                unit="ppm"
                value={mbr.rcAcidPpm}
                min={500}
                max={4000}
                step={100}
                onChange={(v) => setMbr((p) => ({ ...p, rcAcidPpm: v }))}
                helperText="Gợi ý: Axit RC = 1.000 – 2.000 ppm"
              />
            </div>

            <StatusBanner
              ok={isMbrAllOk}
              summaryLabel="Thông số pha chế"
              titleOk="ĐẠT CHUẨN NỒNG ĐỘ RỬA MÀNG MBR — SẴN SÀNG PHA CHẾ"
              titleFail="CẢNH BÁO ĐỎ: NỒNG ĐỘ HÓA CHẤT NGOÀI KHUYẾN CÁO BẢO VỆ MÀNG"
              message={
                isMbrAllOk
                  ? `Các ngưỡng ppm đều nằm trong dải an toàn cho sợi màng PVDF. Tổng Javen ${mbr.javenPct}% cần đong: ${mcJavenLiters.toFixed(2)} L (rửa MC) và ${rcJavenLiters.toFixed(2)} L (rửa RC); ${mbr.acidType}: ${rcAcidKg.toFixed(2)} kg.`
                  : `${!isMcPpmOk ? `Javen rửa MC (${mbr.mcJavenPpm} ppm) ngoài dải 300–500 ppm. ` : ''}${!isRcJavenOk ? `Javen rửa RC (${mbr.rcJavenPpm} ppm) ngoài dải 1.000–3.000 ppm (quá cao dễ giòn sợi màng PVDF!). ` : ''}${!isRcAcidOk ? `${mbr.acidType} (${mbr.rcAcidPpm} ppm) ngoài dải 1.000–2.000 ppm.` : ''}`
              }
              summaryRight={`MC: ${mcJavenLiters.toFixed(1)} L · RC: ${rcJavenLiters.toFixed(1)} L`}
            />
          </section>

          {/* Bảng pha chế Lít xuất xưởng cho công nhân vận hành */}
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-4 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-emerald-500 shrink-0" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">
                    2. Bảng Pha Chế Dung Dịch Rửa Màng MBR (Theo Lít thực tế)
                  </h2>
                  <span className="text-xs text-slate-400 font-mono">
                    Diện tích màng = {areaM2.toLocaleString('vi-VN')} m² · Javen{' '}
                    {mbr.javenPct}% (ρ = {mbr.javenDensity})
                  </span>
                </div>
              </div>
              <ViewModeToggle
                viewMode={mbrViewMode}
                setViewMode={setMbrViewMode}
              />
            </div>

            {mbrViewMode === 'table' ? (
              <div className="overflow-x-auto w-full rounded-lg border border-slate-700/80 print:overflow-visible print:border-gray-300 print:break-inside-avoid">
                <table className="w-full min-w-[720px] text-left border-collapse text-sm print:min-w-0 print:w-full print:text-gray-900">
                  <thead>
                    <tr className="bg-slate-900/90 text-xs font-medium text-slate-400 border-b border-slate-700/80">
                      <th className="py-3 px-4">Quy trình rửa màng</th>
                      <th className="py-3 px-4">Hóa chất sử dụng</th>
                      <th className="py-3 px-4 text-right">Nồng độ (ppm)</th>
                      <th className="py-3 px-4 text-right">Tổng dung dịch</th>
                      <th className="py-3 px-4 text-right">
                        Đong Hóa chất gốc
                      </th>
                      <th className="py-3 px-4 text-right">Nước sạch cấp vào</th>
                      <th className="py-3 px-4 text-right">Thời gian ngâm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    <tr className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-medium text-slate-100">
                        1. Rửa bảo trì (MC — hàng tuần)
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        Javen NaOCl {mbr.javenPct}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          isMcPpmOk ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {mbr.mcJavenPpm} ppm
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {mcTotalVolL.toFixed(0)} Lít
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-400">
                        {mcJavenLiters.toFixed(2)} Lít
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {mcCleanWaterLiters.toFixed(1)} Lít
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-400">
                        30 – 45 phút
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-medium text-slate-100">
                        2. Rửa phục hồi (RC Bước 1 — Hữu cơ)
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        Javen NaOCl {mbr.javenPct}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          isRcJavenOk ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {mbr.rcJavenPpm} ppm
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {rcTotalVolL.toFixed(0)} Lít
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-400">
                        {rcJavenLiters.toFixed(2)} Lít
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {rcCleanWaterJavenL.toFixed(1)} Lít
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-400">
                        2 – 4 giờ
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-medium text-slate-100">
                        3. Rửa phục hồi (RC Bước 2 — Vô cơ)
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {mbr.acidType} (bột 99%)
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          isRcAcidOk ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {mbr.rcAcidPpm} ppm
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {rcTotalVolL.toFixed(0)} Lít
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-400">
                        {rcAcidKg.toFixed(2)} kg
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {rcTotalVolL.toFixed(1)} Lít
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-400">
                        2 – 4 giờ (Xả sạch Javen trước)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    title: '1. Rửa bảo trì (MC — hàng tuần)',
                    chemical: `Javen NaOCl ${mbr.javenPct}%`,
                    ppm: `${mbr.mcJavenPpm} ppm`,
                    ppmOk: isMcPpmOk,
                    totalVol: `${mcTotalVolL.toFixed(0)} Lít`,
                    dose: `${mcJavenLiters.toFixed(2)} Lít`,
                    water: `${mcCleanWaterLiters.toFixed(1)} Lít`,
                    soak: '30 – 45 phút',
                  },
                  {
                    title: '2. Rửa phục hồi (RC Bước 1 — Hữu cơ)',
                    chemical: `Javen NaOCl ${mbr.javenPct}%`,
                    ppm: `${mbr.rcJavenPpm} ppm`,
                    ppmOk: isRcJavenOk,
                    totalVol: `${rcTotalVolL.toFixed(0)} Lít`,
                    dose: `${rcJavenLiters.toFixed(2)} Lít`,
                    water: `${rcCleanWaterJavenL.toFixed(1)} Lít`,
                    soak: '2 – 4 giờ',
                  },
                  {
                    title: '3. Rửa phục hồi (RC Bước 2 — Vô cơ)',
                    chemical: `${mbr.acidType} (bột 99%)`,
                    ppm: `${mbr.rcAcidPpm} ppm`,
                    ppmOk: isRcAcidOk,
                    totalVol: `${rcTotalVolL.toFixed(0)} Lít`,
                    dose: `${rcAcidKg.toFixed(2)} kg`,
                    water: `${rcTotalVolL.toFixed(1)} Lít`,
                    soak: '2 – 4 giờ (Xả sạch Javen trước)',
                  },
                ].map((step) => (
                  <div
                    key={step.title}
                    className="bg-slate-800 p-4 rounded-lg border border-slate-700 shadow-sm space-y-2.5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900 print:break-inside-avoid"
                  >
                    <div className="pb-2 border-b border-slate-700/70">
                      <h3 className="text-sm font-semibold text-slate-100">
                        {step.title}
                      </h3>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">Hóa chất</span>
                        <span className="text-slate-100 font-medium text-right">
                          {step.chemical}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">Nồng độ</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            step.ppmOk ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {step.ppm}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">Tổng dung dịch</span>
                        <span className="text-slate-100 font-medium font-mono tabular-nums">
                          {step.totalVol}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">Đong Hóa chất gốc</span>
                        <span className="font-mono font-bold tabular-nums text-emerald-400">
                          {step.dose}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">Nước sạch cấp vào</span>
                        <span className="text-slate-100 font-medium font-mono tabular-nums">
                          {step.water}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-700/60">
                        <span className="text-slate-400">Thời gian ngâm</span>
                        <span className="text-slate-100 font-medium text-right">
                          {step.soak}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: TÍNH LƯU LƯỢNG BƠM ĐỊNH LƯỢNG */}
      {activeTab === 'dosing_pump' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Thông số Pha Hóa chất &amp; Bơm Định lượng
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tính nhanh lưu lượng bơm (L/h), hiệu chuẩn cốc đong (mL/phút),
                  thời gian hết bồn và % hành trình vặn núm bơm.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (designQAvgM3h > 0) {
                    setDosingPump((p) => ({
                      ...p,
                      qWaterM3h: Number(designQAvgM3h.toFixed(2)),
                    }));
                  }
                }}
                disabled={designQAvgM3h <= 0}
                title={`Đồng bộ lưu lượng thiết kế (${Number(designQAvgM3h || 0).toFixed(2)} m³/h)`}
                className="no-print print:hidden inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-500/35 text-xs font-semibold text-emerald-400 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Lấy từ Q thiết kế ({Number(designQAvgM3h || 0).toFixed(1)} m³/h)
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <NumberField
                id="dp-qwater"
                label="Lưu lượng nước thải cần châm"
                unit="m³/h"
                value={dosingPump.qWaterM3h}
                min={0}
                max={100000}
                step={1}
                onChange={(v) => setDosingPump((p) => ({ ...p, qWaterM3h: v }))}
                helperText="Lưu lượng thực tế đang chạy qua cụm châm hóa chất"
              />

              <NumberField
                id="dp-dosage"
                label="Liều lượng hóa chất sử dụng"
                unit="mg/L (g/m³)"
                value={dosingPump.dosageMgL}
                min={0}
                max={50000}
                step={5}
                onChange={(v) => setDosingPump((p) => ({ ...p, dosageMgL: v }))}
                helperText="Nồng độ hoạt chất cần châm vào dòng nước (1 mg/L = 1 g/m³)"
              />

              <NumberField
                id="dp-mass"
                label="Lượng hóa chất cân pha vào bồn"
                unit="kg"
                value={dosingPump.chemMassKg}
                min={0}
                max={50000}
                step={1}
                onChange={(v) =>
                  setDosingPump((p) => ({ ...p, chemMassKg: v }))
                }
                helperText="Khối lượng hóa chất thương phẩm cân/đổ vào 1 bồn pha"
              />

              <NumberField
                id="dp-tank"
                label="Thể tích bồn pha hóa chất"
                unit="Lít"
                value={dosingPump.tankVolL}
                min={1}
                max={100000}
                step={50}
                onChange={(v) => setDosingPump((p) => ({ ...p, tankVolL: v }))}
                helperText="Tổng thể tích dung dịch sau khi hòa tan đầy mức vận hành"
              />

              <NumberField
                id="dp-purity"
                label="Nồng độ nguyên chất / Độ tinh khiết"
                unit="%"
                value={dosingPump.purityPct}
                min={0}
                max={100}
                step={1}
                onChange={(v) => setDosingPump((p) => ({ ...p, purityPct: v }))}
                helperText="VD: 100% nếu tính theo thương phẩm, 99% NaOH vảy, 32% NaOH lỏng, 10% Javen"
              />

              <NumberField
                id="dp-pumpmax"
                label="Lưu lượng max của bơm định lượng"
                unit="L/h"
                value={dosingPump.pumpMaxLh}
                min={0}
                max={10000}
                step={1}
                onChange={(v) => setDosingPump((p) => ({ ...p, pumpMaxLh: v }))}
                helperText="Tùy chọn — dùng để tính % hành trình vặn núm bơm (Stroke %)"
              />
            </div>

            {/* 2 Thẻ Kết quả Chính nổi bật */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 sm:p-5 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Lưu lượng bơm định lượng cần chạy
                  </span>
                  <Gauge className="h-4 w-4 text-emerald-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-400 tabular-nums">
                  {Number(dpPumpFlowLh || 0).toFixed(2)}{' '}
                  <span className="text-base sm:text-lg font-semibold">L/h</span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Nhu cầu hoạt chất = {Number(dpReqPureGh || 0).toFixed(1)} g/giờ
                  ({(Number(dpReqPureGh || 0) / 1000).toFixed(3)} kg/h)
                </p>
              </div>

              <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-4 sm:p-5 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                    Lưu lượng hiệu chuẩn cốc đong
                  </span>
                  <Beaker className="h-4 w-4 text-sky-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-sky-300 tabular-nums">
                  {Number(dpPumpFlowMlMin || 0).toFixed(1)}{' '}
                  <span className="text-base sm:text-lg font-semibold">
                    mL/phút
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Tương đương {(Number(dpPumpFlowMlMin || 0) / 60).toFixed(2)}{' '}
                  mL/giây (đong kiểm tra trong 1 phút)
                </p>
              </div>
            </div>

            {/* 3 Thẻ Thông số Phụ */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 space-y-1 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs font-medium text-slate-400">
                  Nồng độ dung dịch trong bồn
                </div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                  {Number(dpTankConcGL || 0).toFixed(2)} g/L
                </div>
                <div className="font-mono text-xs text-emerald-400 tabular-nums">
                  ≈ {Number(dpTankConcPct || 0).toFixed(2)}% (w/v) ·{' '}
                  {(Number(dpPureMassG || 0) / 1000).toFixed(2)} kg hoạt chất
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 space-y-1 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs font-medium text-slate-400">
                  Thời gian dùng hết 1 bồn pha
                </div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                  {Number(dpTankDurationH || 0).toFixed(1)} giờ
                </div>
                <div className="font-mono text-xs text-slate-400 tabular-nums">
                  ≈ {(Number(dpTankDurationH || 0) / 24).toFixed(2)} ngày vận
                  hành liên tục
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 space-y-1.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
                  <span>% Hành trình bơm (Stroke)</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    Max {Number(dpPumpMaxLh || 0).toFixed(1)} L/h
                  </span>
                </div>
                <div
                  className={`font-mono text-lg font-bold tabular-nums ${
                    dpStrokeStatus === 'over'
                      ? 'text-red-400'
                      : dpStrokeStatus === 'low'
                      ? 'text-amber-400'
                      : dpStrokeStatus === 'optimal'
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }`}
                >
                  {Number(dpStrokePct || 0).toFixed(1)}%
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 border border-slate-700/70 overflow-hidden print:hidden">
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, Number(dpStrokePct || 0)))}%`,
                    }}
                    className={`h-full transition-all duration-200 ${
                      dpStrokeStatus === 'over'
                        ? 'bg-red-600'
                        : dpStrokeStatus === 'low'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Cảnh báo vận hành theo % hành trình bơm */}
            {dpStrokeStatus === 'over' && (
              <div
                role="status"
                className="rounded-xl border border-red-500/40 bg-red-500/15 p-4 flex items-start gap-3 text-red-200 print:break-inside-avoid"
              >
                <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    VƯỢT CÔNG SUẤT BƠM ({Number(dpStrokePct || 0).toFixed(1)}%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    Vượt công suất bơm! Cần tăng nồng độ pha hoặc đổi bơm lớn
                    hơn (cần {Number(dpPumpFlowLh || 0).toFixed(2)} L/h &gt; max{' '}
                    {Number(dpPumpMaxLh || 0).toFixed(1)} L/h).
                  </p>
                </div>
              </div>
            )}

            {dpStrokeStatus === 'low' && (
              <div
                role="status"
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-4 flex items-start gap-3 text-amber-200 print:break-inside-avoid"
              >
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    CẢNH BÁO HÀNH TRÌNH BƠM THẤP (
                    {Number(dpStrokePct || 0).toFixed(1)}%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    Hành trình bơm quá thấp (&lt;15%), độ chính xác kém. Nên pha
                    loãng dung dịch hơn.
                  </p>
                </div>
              </div>
            )}

            {dpStrokeStatus === 'optimal' && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 flex items-start gap-3 text-emerald-200 print:break-inside-avoid"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    DẢI VẬN HÀNH TỐI ƯU ({Number(dpStrokePct || 0).toFixed(1)}%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    Bơm hoạt động trong dải tối ưu (15% – 100%). Chỉnh núm hành
                    trình khoảng {Number(dpStrokePct || 0).toFixed(0)}% và kiểm
                    tra cốc đong đạt {Number(dpPumpFlowMlMin || 0).toFixed(1)}{' '}
                    mL/phút.
                  </p>
                </div>
              </div>
            )}

            {dpStrokeStatus === 'idle' && (
              <div
                role="status"
                className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 text-xs sm:text-sm text-slate-400 print:break-inside-avoid"
              >
                Nhập đầy đủ lưu lượng nước, liều lượng, khối lượng pha, thể tích
                bồn và lưu lượng max của bơm (&gt; 0) để đánh giá % hành trình
                vặn núm bơm.
              </div>
            )}

            <SummaryTable
              headers={[
                'Thông số tính toán bơm định lượng',
                'Công thức / Cơ sở',
                'Kết quả',
                'Ghi chú hiện trường',
              ]}
              rows={[
                [
                  'Khối lượng hoạt chất trong bồn',
                  `${Number(dpChemMassKg || 0).toFixed(2)} kg × ${Number(dpPurityPct || 0).toFixed(1)}%`,
                  `${Number(dpPureMassG || 0).toFixed(0)} g (${(Number(dpPureMassG || 0) / 1000).toFixed(2)} kg)`,
                  'Tính theo nồng độ nguyên chất thực tế',
                ],
                [
                  'Nồng độ dung dịch trong bồn pha',
                  `M_hoạt chất / ${Number(dpTankVolL || 0).toFixed(0)} L`,
                  `${Number(dpTankConcGL || 0).toFixed(2)} g/L (${Number(dpTankConcPct || 0).toFixed(2)}%)`,
                  'Khuấy tan đều trước khi chạy bơm',
                ],
                [
                  'Lượng hoạt chất cần châm mỗi giờ',
                  `${Number(dpQWaterM3h || 0).toFixed(2)} m³/h × ${Number(dpDosageMgL || 0).toFixed(1)} mg/L`,
                  `${Number(dpReqPureGh || 0).toFixed(1)} g/giờ`,
                  'Tải lượng hóa chất yêu cầu theo lưu lượng nước',
                ],
                [
                  'Lưu lượng bơm định lượng & cốc đong',
                  'Q_bơm = Lượng châm / C_bồn',
                  `${Number(dpPumpFlowLh || 0).toFixed(2)} L/h (${Number(dpPumpFlowMlMin || 0).toFixed(1)} mL/phút)`,
                  `Hết 1 bồn sau ${Number(dpTankDurationH || 0).toFixed(1)} giờ · Stroke ${Number(dpStrokePct || 0).toFixed(1)}%`,
                ],
              ]}
            />
          </section>
        </div>
      )}

      <EquipmentSelector
        key={`omnieco_equipments_operations_${activeTab}`}
        moduleLabel={
          OPS_EQUIPMENT_LABELS[activeTab] || 'Hệ thống Châm hóa chất Vận hành'
        }
        storageKey={`omnieco_equipments_operations_${activeTab}`}
      />
    </div>
  );
}

function SummaryTable({ headers, rows }) {
  const [viewMode, setViewMode] = useState('table');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-400">
          Bảng tổng hợp định mức pha chế
        </span>
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>

      {viewMode === 'table' ? (
        <div className="overflow-x-auto w-full rounded-lg border border-slate-700/80 print:overflow-visible print:border-gray-300 print:break-inside-avoid">
          <table className="w-full min-w-[640px] text-left border-collapse text-sm print:min-w-0 print:w-full print:text-gray-900">
            <thead>
              <tr className="bg-slate-900/90 text-xs font-medium text-slate-400 border-b border-slate-700/80">
                {headers.map((h) => (
                  <th key={h} className="py-3 px-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {rows.map((cells, idx) => (
                <tr key={idx} className="hover:bg-slate-900/40">
                  {cells.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-3 px-4 ${
                        cIdx === 0
                          ? 'font-medium text-slate-100'
                          : cIdx === 2
                          ? 'font-mono font-semibold text-emerald-400 tabular-nums'
                          : 'text-slate-300 font-mono text-xs tabular-nums'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((cells, idx) => (
            <div
              key={idx}
              className="bg-slate-800 p-4 rounded-lg border border-slate-700 shadow-sm space-y-2.5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900 print:break-inside-avoid"
            >
              <div className="pb-2 border-b border-slate-700/70">
                <h4 className="text-sm font-semibold text-slate-100 leading-snug">
                  {cells[0]}
                </h4>
              </div>
              <div className="space-y-1.5 text-xs">
                {cells.slice(1).map((cell, offset) => {
                  const cIdx = offset + 1;
                  return (
                    <div
                      key={headers[cIdx] ?? cIdx}
                      className="flex items-start justify-between gap-3"
                    >
                      <span className="text-slate-400 shrink-0">
                        {headers[cIdx]}
                      </span>
                      <span
                        className={`text-right font-mono tabular-nums ${
                          cIdx === 2
                            ? 'font-semibold text-emerald-400'
                            : 'font-medium text-slate-100'
                        }`}
                      >
                        {cell}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
