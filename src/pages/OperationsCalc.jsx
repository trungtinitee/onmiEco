import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Beaker,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FlaskConical,
  Gauge,
  Info,
  Printer,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import {
  NumberField,
  StatusBanner,
  ViewModeToggle,
} from '../components/CalcPrimitives';
import EquipmentSelector from '../components/EquipmentSelector';
import { useProjectState } from '../hooks/useProjectState';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { safeSetItem } from '../utils/storage';

const OPS_EQUIPMENT_LABELS = {
  nutrient: 'Hệ thống Châm Dinh dưỡng (N, P)',
  carbon: 'Hệ thống Châm Carbon (Mật rỉ/Methanol)',
  alkalinity: 'Hệ thống Châm Hóa chất Bù Kiềm',
  mbr_clean: 'Hệ thống Rửa màng MBR (MC/RC)',
  dosing_pump: 'Hệ thống Bơm Định lượng Hóa chất',
  microbe_startup: 'Hệ thống Nuôi cấy Vi sinh & Khởi động',
};

const OPS_TABS = [
  { id: 'nutrient', label: 'Dinh dưỡng (100:5:1)', icon: FlaskConical },
  { id: 'carbon', label: 'Carbon khử Nitơ', icon: Beaker },
  { id: 'alkalinity', label: 'Bù Kiềm Nitrat hóa (7,14)', icon: Droplets },
  { id: 'mbr_clean', label: 'Rửa màng MBR (MC/RC)', icon: Sparkles },
  { id: 'dosing_pump', label: 'Bơm Định lượng', icon: Gauge },
  { id: 'microbe_startup', label: 'Nuôi cấy Vi sinh', icon: Sprout },
];

const STARTUP_CARBON_SOURCES = {
  molasses: {
    id: 'molasses',
    label: 'Mật rỉ đường (mặc định 550 g BOD/kg)',
    shortName: 'Mật rỉ đường',
    defaultBodGKg: 550,
  },
  glucose: {
    id: 'glucose',
    label: 'Đường Glucose / Tinh bột (700 g BOD/kg)',
    shortName: 'Glucose công nghiệp',
    defaultBodGKg: 700,
  },
  custom: {
    id: 'custom',
    label: 'Nguồn Carbon khác (tự nhập g/kg)',
    shortName: 'Nguồn Carbon bổ sung',
    defaultBodGKg: 550,
  },
};

const STARTUP_PHASE_SPLITS = {
  14: [
    { stage: 1, label: 'GĐ 1: Ngày 1–3', daysCount: 3, loadFrac: 0.25, flowPctText: '20–30%' },
    { stage: 2, label: 'GĐ 2: Ngày 4–7', daysCount: 4, loadFrac: 0.5, flowPctText: '50%' },
    { stage: 3, label: 'GĐ 3: Ngày 8–11', daysCount: 4, loadFrac: 0.75, flowPctText: '75%' },
    { stage: 4, label: 'GĐ 4: Ngày 12–14', daysCount: 3, loadFrac: 1.0, flowPctText: '100%' },
  ],
  21: [
    { stage: 1, label: 'GĐ 1: Ngày 1–5', daysCount: 5, loadFrac: 0.25, flowPctText: '20–30%' },
    { stage: 2, label: 'GĐ 2: Ngày 6–10', daysCount: 5, loadFrac: 0.5, flowPctText: '50%' },
    { stage: 3, label: 'GĐ 3: Ngày 11–16', daysCount: 6, loadFrac: 0.75, flowPctText: '75%' },
    { stage: 4, label: 'GĐ 4: Ngày 17–21', daysCount: 5, loadFrac: 1.0, flowPctText: '100%' },
  ],
  30: [
    { stage: 1, label: 'GĐ 1: Ngày 1–7', daysCount: 7, loadFrac: 0.25, flowPctText: '20–30%' },
    { stage: 2, label: 'GĐ 2: Ngày 8–15', daysCount: 8, loadFrac: 0.5, flowPctText: '50%' },
    { stage: 3, label: 'GĐ 3: Ngày 16–23', daysCount: 8, loadFrac: 0.75, flowPctText: '75%' },
    { stage: 4, label: 'GĐ 4: Ngày 24–30', daysCount: 7, loadFrac: 1.0, flowPctText: '100%' },
  ],
};

function createStartupBomId() {
  return `BOM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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
  const {
    hydraulics,
    bioQuality,
    currentProjectId,
    currentProject,
    openPrintModal,
  } = useAppContext();
  const [activeTab, setActiveTab] = useState('nutrient');
  const [mbrViewMode, setMbrViewMode] = useState('table');
  const [startupViewMode, setStartupViewMode] = useState('table');
  const [startupBomModalOpen, setStartupBomModalOpen] = useState(false);
  const [startupToast, setStartupToast] = useState(null);

  useBodyScrollLock(startupBomModalOpen);

  useEffect(() => {
    if (!startupBomModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setStartupBomModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [startupBomModalOpen]);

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

  // --- TAB 6: NUÔI CẤY VI SINH & KHỞI ĐỘNG ---
  const designQAvgM3d = Number(hydraulics?.qAvgM3d ?? hydraulics?.qDay ?? 0);
  const initialStartupQ =
    Number.isFinite(designQAvgM3d) && designQAvgM3d > 0
      ? Number(designQAvgM3d.toFixed(1))
      : 50;
  const [startup, setStartup] = useProjectState('ops_microbe_startup', {
    systemType: 'aerobic', // aerobic (BOD:N:P = 100:5:1) | anaerobic (COD:N:P = 350:5:1)
    tankVolM3: 50,
    qDesignM3d: initialStartupQ,
    startupDays: 14, // 14 | 21 | 30
    seedType: 'liquid_sludge', // liquid_sludge | cake_sludge | commercial_bio
    seedMlssMgL: 8000,
    targetMlssMgL: 2000,
    cakeMoisturePct: 85,
    bioInitDose: 100,
    bioMaintDose: 20,
    bioUnit: 'g', // g | mL
    feedMode: 'synthetic', // synthetic | wastewater_supplement
    fmTarget: 0.15, // kg BOD / (kg MLSS · ngày)
    anaerobicOlrTarget: 0.3, // kg COD / (m³ · ngày)
    inBodMgL: Number(bioQuality?.bodIn) > 0 ? Number(bioQuality.bodIn) : 250,
    inNMgL: 10,
    inPMgL: 1.5,
    carbonSource: 'molasses', // molasses | glucose | custom
    molassesBodGKg: 550,
    pSource: 'dap', // dap | super_p
    nSource: 'ure',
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

  // === CALCULATIONS: 6. NUÔI CẤY VI SINH & KHỞI ĐỘNG ===
  const stSystem = startup.systemType === 'anaerobic' ? 'anaerobic' : 'aerobic';
  const stIsAerobic = stSystem === 'aerobic';
  const stOrgLabel = stIsAerobic ? 'BOD₅' : 'COD';
  const stRatioLabel = stIsAerobic ? 'BOD:N:P = 100:5:1' : 'COD:N:P = 350:5:1';
  const stTankVol = Math.max(0, Number(startup.tankVolM3) || 0);
  const stQDesign = Math.max(0, Number(startup.qDesignM3d) || 0);
  const stDays = [14, 21, 30].includes(Number(startup.startupDays))
    ? Number(startup.startupDays)
    : 14;
  const stSeedType = ['liquid_sludge', 'cake_sludge', 'commercial_bio'].includes(
    startup.seedType
  )
    ? startup.seedType
    : 'liquid_sludge';
  const stFeedMode =
    startup.feedMode === 'wastewater_supplement'
      ? 'wastewater_supplement'
      : 'synthetic';

  const stSeedMlss = Math.max(0, Number(startup.seedMlssMgL) || 0);
  const stTargetMlss = Math.max(0, Number(startup.targetMlssMgL) || 0);
  const stCakeMoisture = Math.min(
    99.5,
    Math.max(0, Number(startup.cakeMoisturePct) || 0)
  );
  const stBioInitDose = Math.max(0, Number(startup.bioInitDose) || 0);
  const stBioMaintDose = Math.max(0, Number(startup.bioMaintDose) || 0);
  const stBioUnit = startup.bioUnit === 'mL' ? 'mL' : 'g';

  const stFmTarget = Math.max(0, Number(startup.fmTarget) || 0);
  const stOlrTarget = Math.max(0, Number(startup.anaerobicOlrTarget) || 0);
  const stInOrg = Math.max(0, Number(startup.inBodMgL) || 0);
  const stInN = Math.max(0, Number(startup.inNMgL) || 0);
  const stInP = Math.max(0, Number(startup.inPMgL) || 0);

  const stCarbonSource =
    STARTUP_CARBON_SOURCES[startup.carbonSource] ||
    STARTUP_CARBON_SOURCES.molasses;
  const stCarbonBodGKg = Math.max(0, Number(startup.molassesBodGKg) || 0);
  const stPSource = startup.pSource === 'super_p' ? 'super_p' : 'dap';
  const stPChemName =
    stPSource === 'dap' ? 'Phân DAP (20% P, 18% N)' : 'Supe Lân (7% P)';
  const stPChemShort = stPSource === 'dap' ? 'DAP' : 'Supe Lân';

  // 1) Lượng giống vi sinh cần mua
  const stLiquidSludgeM3 =
    stSeedMlss > 0 ? (stTankVol * stTargetMlss) / stSeedMlss : 0;
  const stCakeDryFraction = Math.max(0, 1 - stCakeMoisture / 100);
  const stCakeSludgeKg =
    stCakeDryFraction > 0
      ? (stTankVol * stTargetMlss) / (1000 * stCakeDryFraction)
      : 0;
  const stBioMaintDays = Math.max(0, stDays - 1);
  const stBioInitTotal = stTankVol * stBioInitDose;
  const stBioMaintTotal = stTankVol * stBioMaintDose * stBioMaintDays;
  const stBioGrandTotal = stBioInitTotal + stBioMaintTotal;
  const stBioGrandKgOrL = stBioGrandTotal / 1000;
  const stBioLargeUnit = stBioUnit === 'mL' ? 'Lít' : 'kg';

  const stSeedSummary =
    stSeedType === 'liquid_sludge'
      ? {
          valueText: `${Number(stLiquidSludgeM3 || 0).toFixed(2)} m³`,
          subText: `Bùn lỏng ${stSeedMlss.toLocaleString('vi-VN')} mg/L → MLSS mục tiêu ${stTargetMlss.toLocaleString('vi-VN')} mg/L`,
          bomName: `Bùn vi sinh lỏng (${stIsAerobic ? 'Hiếu khí' : 'Kỵ khí'})`,
          bomSpecs: `Nồng độ MLSS ≈ ${stSeedMlss.toLocaleString('vi-VN')} mg/L · Cấy bể ${stTankVol} m³ đạt ${stTargetMlss.toLocaleString('vi-VN')} mg/L`,
          bomUnit: 'm³',
          bomQty: Number(Number(stLiquidSludgeM3 || 0).toFixed(2)),
        }
      : stSeedType === 'cake_sludge'
      ? {
          valueText: `${Number(stCakeSludgeKg || 0).toFixed(1)} kg`,
          subText: `Bùn ép độ ẩm ${Number(stCakeMoisture || 0).toFixed(0)}% (chất khô ${(100 - Number(stCakeMoisture || 0)).toFixed(0)}%)`,
          bomName: `Bùn vi sinh ép / bùn bánh (${stIsAerobic ? 'Hiếu khí' : 'Kỵ khí'})`,
          bomSpecs: `Độ ẩm ${Number(stCakeMoisture || 0).toFixed(0)}% · Cấy bể ${stTankVol} m³ đạt MLSS ${stTargetMlss.toLocaleString('vi-VN')} mg/L`,
          bomUnit: 'kg',
          bomQty: Number(Number(stCakeSludgeKg || 0).toFixed(1)),
        }
      : {
          valueText:
            stBioGrandTotal >= 1000
              ? `${Number(stBioGrandKgOrL || 0).toFixed(2)} ${stBioLargeUnit}`
              : `${Number(stBioGrandTotal || 0).toFixed(0)} ${stBioUnit}`,
          subText: `Cấy đầu: ${Number(stBioInitTotal || 0).toFixed(0)} ${stBioUnit} + Duy trì ${stBioMaintDays} ngày: ${Number(stBioMaintTotal || 0).toFixed(0)} ${stBioUnit}`,
          bomName: `Men vi sinh công nghiệp (${stIsAerobic ? 'Hiếu khí' : 'Kỵ khí'})`,
          bomSpecs: `Cấy ban đầu ${stBioInitDose} ${stBioUnit}/m³ + bổ sung ${stBioMaintDose} ${stBioUnit}/m³·ngày × ${stBioMaintDays} ngày (bể ${stTankVol} m³)`,
          bomUnit: stBioGrandTotal >= 1000 ? stBioLargeUnit : stBioUnit,
          bomQty:
            stBioGrandTotal >= 1000
              ? Number(Number(stBioGrandKgOrL || 0).toFixed(2))
              : Number(Number(stBioGrandTotal || 0).toFixed(0)),
        };

  // 2) Hàm tính dinh dưỡng C-N-P theo mức tải (loadFrac: 0.25 -> 1.0)
  const stBaseSynthOrgKg100 = stIsAerobic
    ? ((stTankVol * stTargetMlss) / 1000) * stFmTarget
    : stTankVol * stOlrTarget;

  const calcStartupDaily = (loadFrac) => {
    const frac = Math.max(0, Number(loadFrac) || 0);
    const qFlowM3d = stQDesign * frac;
    const nRatio = stIsAerobic ? 0.05 : 5 / 350;
    const pRatio = stIsAerobic ? 0.01 : 1 / 350;

    let totalOrgKg = 0;
    let reqOrgSuppKg = 0;
    let availNKg = 0;
    let availPKg = 0;

    if (stFeedMode === 'synthetic') {
      totalOrgKg = stBaseSynthOrgKg100 * frac;
      reqOrgSuppKg = totalOrgKg;
    } else {
      const wwOrgKg = (qFlowM3d * stInOrg) / 1000;
      const minOrgKg = stBaseSynthOrgKg100 * frac;
      totalOrgKg = Math.max(wwOrgKg, minOrgKg);
      reqOrgSuppKg = Math.max(0, minOrgKg - wwOrgKg);
      availNKg = (qFlowM3d * stInN) / 1000;
      availPKg = (qFlowM3d * stInP) / 1000;
    }

    const molassesKgDay =
      stCarbonBodGKg > 0 ? (reqOrgSuppKg * 1000) / stCarbonBodGKg : 0;
    const reqNKg = totalOrgKg * nRatio;
    const reqPKg = totalOrgKg * pRatio;

    const deficitPKg = Math.max(0, reqPKg - availPKg);
    const deficitNKg = Math.max(0, reqNKg - availNKg);

    const pChemKgDay =
      stPSource === 'dap' ? deficitPKg / 0.2 : deficitPKg / 0.07;
    const nFromDapKg = stPSource === 'dap' ? pChemKgDay * 0.18 : 0;
    const ureKgDay = Math.max(0, deficitNKg - nFromDapKg) / 0.46;

    return {
      qFlowM3d,
      totalOrgKg,
      reqOrgSuppKg,
      molassesKgDay,
      ureKgDay,
      pChemKgDay,
      nFromDapKg,
      deficitNKg,
      deficitPKg,
    };
  };

  const stDaily100 = calcStartupDaily(1.0);
  const stPhaseDefs = STARTUP_PHASE_SPLITS[stDays] || STARTUP_PHASE_SPLITS[14];

  const stPhases = stPhaseDefs.map((phase) => {
    const daily = calcStartupDaily(phase.loadFrac);
    let controls = '';
    let steps = '';

    if (phase.stage === 1) {
      controls = stIsAerobic
        ? 'pH: 6,5–8,0 · DO: 2,0–3,0 mg/L · SV30: 5–10%'
        : 'pH: 6,8–7,4 · DO < 0,2 mg/L · VFA/Alk < 0,3';
      if (stSeedType === 'cake_sludge') {
        steps =
          'Đánh tan bùn ép với nước sạch qua rây lọc rác rồi cấp vào bể; sục khí/khuấy nhẹ 2–4 giờ để bùn bung bông trước khi nạp tải. Hòa tan mật rỉ + phân bón châm rải đều 2–3 lần/ngày.';
      } else if (stSeedType === 'commercial_bio') {
        steps =
          'Ủ hoạt hóa men vi sinh với nước sạch + ít mật rỉ có sục khí 2–4 giờ trước khi cấy toàn bể. Châm dinh dưỡng chia đều 2–3 lần/ngày, theo dõi lớp bọt trắng mỏng hình thành.';
      } else {
        steps =
          'Chứa sẵn 40–50% nước sạch trong bể rồi bơm bùn lỏng vào để tránh sốc tải. Duy trì tuần hoàn/sục khí ổn định, hòa tan mật rỉ + phân bón châm rải đều 2–3 lần/ngày.';
      }
    } else if (phase.stage === 2) {
      controls = stIsAerobic
        ? 'pH: 6,8–7,8 · DO: 2,0–3,5 mg/L · SV30: 10–15%'
        : 'pH: 6,8–7,4 · DO < 0,2 mg/L · VFA/Alk < 0,3';
      steps = stIsAerobic
        ? 'Tăng lưu lượng nước thải lên 50% Q thiết kế; châm dinh dưỡng chia 2–3 ca/ngày. Quan sát bọt trắng mịn (dấu hiệu vi sinh non phát triển), đo SV30 mỗi sáng và mở bơm hồi lưu bùn RAS.'
        : 'Nâng lưu lượng nước thải lên 50% Q thiết kế; chạy bơm tuần hoàn đáy bể đều đặn, tuyệt đối tránh lọt khí O₂. Kiểm tra độ kiềm đầu ra ≥ 1.000 mg CaCO₃/L và tỷ số VFA/Alk.';
    } else if (phase.stage === 3) {
      controls = stIsAerobic
        ? 'pH: 6,8–7,8 · DO: 2,5–4,0 mg/L · SV30: 15–25%'
        : 'pH: 6,8–7,5 · DO < 0,2 mg/L · VFA/Alk < 0,35';
      steps = stIsAerobic
        ? 'Tăng tải lên 75% Q thiết kế; giảm dần mật rỉ nếu tải hữu cơ nước thải đã tăng đủ. Theo dõi bông bùn chuyển màu nâu vàng, lắng nhanh, nước mặt sau lắng trong dần và bọt trắng giảm rõ.'
        : 'Tăng tải lên 75% Q thiết kế; theo dõi lưu lượng khí Biogas tăng dần và kiểm soát vận tốc dâng nước không để cuốn trôi bùn hạt qua máng tràn.';
    } else {
      controls = stIsAerobic
        ? 'pH: 7,0–7,5 · DO: 2,0–4,0 mg/L · SV30: 25–35%'
        : 'pH: 6,8–7,5 · DO < 0,2 mg/L · VFA/Alk < 0,4';
      steps = stIsAerobic
        ? 'Vận hành 100% lưu lượng thiết kế; ngưng châm mồi mật rỉ khi SV30 đạt 25–35%, chỉ duy trì bổ sung Urê/Lân nếu nước thải thiếu N/P. Lấy mẫu COD/BOD/NH₄⁺ đầu ra đánh giá nghiệm thu.'
        : 'Vận hành 100% lưu lượng thiết kế; kiểm tra hiệu suất giảm COD (65–80%) và áp suất khí Biogas ổn định. Chuyển sang quy trình vận hành thường xuyên.';
    }

    return {
      ...phase,
      daily,
      controls,
      steps,
    };
  });

  const stTotalMolassesKg = stPhases.reduce(
    (sum, ph) => sum + ph.daysCount * ph.daily.molassesKgDay,
    0
  );
  const stTotalUreKg = stPhases.reduce(
    (sum, ph) => sum + ph.daysCount * ph.daily.ureKgDay,
    0
  );
  const stTotalPChemKg = stPhases.reduce(
    (sum, ph) => sum + ph.daysCount * ph.daily.pChemKgDay,
    0
  );

  // Danh sách vật tư chuẩn bị đẩy sang BOM Dự án
  const startupBomPreviewItems = useMemo(() => {
    const unitProcess = 'Nuôi cấy vi sinh khởi động';
    const category = 'Hóa chất & Vi sinh khởi động';
    const items = [];

    if (stSeedSummary.bomQty > 0) {
      items.push({
        id: `STARTUP-SEED-${stSeedType.toUpperCase()}`,
        code: 'NC-GIONG',
        unitProcess,
        category,
        name: stSeedSummary.bomName,
        specs: stSeedSummary.bomSpecs,
        power: 0,
        brand: '',
        unit: stSeedSummary.bomUnit,
        quantity: stSeedSummary.bomQty,
        note: `Lộ trình khởi động ${stDays} ngày · Bể ${stTankVol} m³`,
      });
    }

    if (stTotalMolassesKg > 0) {
      items.push({
        id: 'STARTUP-CARBON',
        code: 'NC-CARBON',
        unitProcess,
        category,
        name: stCarbonSource.shortName,
        specs: `Hàm lượng hữu cơ ${stCarbonBodGKg} g ${stOrgLabel}/kg · Mức đỉnh ${Number(stDaily100.molassesKgDay || 0).toFixed(1)} kg/ngày`,
        power: 0,
        brand: '',
        unit: 'kg',
        quantity: Number(Number(stTotalMolassesKg || 0).toFixed(1)),
        note: `Tổng nhu cầu cả đợt ${stDays} ngày nuôi cấy`,
      });
    }

    if (stTotalUreKg > 0) {
      items.push({
        id: 'STARTUP-URE',
        code: 'NC-URE',
        unitProcess,
        category,
        name: 'Phân Urê công nghiệp (46% N)',
        specs: `Đã trừ chéo lượng N từ ${stPChemShort} · Mức đỉnh ${Number(stDaily100.ureKgDay || 0).toFixed(2)} kg/ngày`,
        power: 0,
        brand: '',
        unit: 'kg',
        quantity: Number(Number(stTotalUreKg || 0).toFixed(1)),
        note: `Tổng nhu cầu cả đợt ${stDays} ngày (${stRatioLabel})`,
      });
    }

    if (stTotalPChemKg > 0) {
      items.push({
        id: `STARTUP-P-${stPSource.toUpperCase()}`,
        code: 'NC-LAN',
        unitProcess,
        category,
        name: stPChemName,
        specs: `Cấp Photpho cho vi sinh · Mức đỉnh ${Number(stDaily100.pChemKgDay || 0).toFixed(2)} kg/ngày`,
        power: 0,
        brand: '',
        unit: 'kg',
        quantity: Number(Number(stTotalPChemKg || 0).toFixed(1)),
        note: `Tổng nhu cầu cả đợt ${stDays} ngày (${stRatioLabel})`,
      });
    }

    return items;
  }, [
    stSeedSummary,
    stSeedType,
    stDays,
    stTankVol,
    stTotalMolassesKg,
    stCarbonSource.shortName,
    stCarbonBodGKg,
    stOrgLabel,
    stDaily100.molassesKgDay,
    stTotalUreKg,
    stPChemShort,
    stDaily100.ureKgDay,
    stRatioLabel,
    stTotalPChemKg,
    stPSource,
    stPChemName,
    stDaily100.pChemKgDay,
  ]);

  const handleConfirmPushStartupBom = useCallback(() => {
    if (startupBomPreviewItems.length === 0) {
      setStartupBomModalOpen(false);
      setStartupToast({
        ok: false,
        message: 'Chưa có vật tư nuôi cấy (khối lượng > 0) để đẩy sang BOM.',
      });
      return;
    }

    const bomKey = `omniEco_BOM_${currentProjectId || 'default-project'}`;
    let existing = [];
    try {
      const raw = window.localStorage.getItem(bomKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) existing = parsed;
    } catch {
      existing = [];
    }

    const merged = [...existing];
    let addedCount = 0;
    let updatedCount = 0;

    startupBomPreviewItems.forEach((incoming) => {
      const idx = merged.findIndex(
        (item) =>
          item.id === incoming.id &&
          String(item.unitProcess || '').toLowerCase() ===
            incoming.unitProcess.toLowerCase()
      );
      if (idx >= 0) {
        merged[idx] = {
          ...merged[idx],
          ...incoming,
          bomId: merged[idx].bomId || createStartupBomId(),
        };
        updatedCount += 1;
      } else {
        merged.push({
          bomId: createStartupBomId(),
          ...incoming,
        });
        addedCount += 1;
      }
    });

    const saved = safeSetItem(bomKey, JSON.stringify(merged));
    setStartupBomModalOpen(false);
    if (saved) {
      setStartupToast({
        ok: true,
        message: `Đã đẩy ${addedCount + updatedCount} mục vật tư vào BOM Dự án "${currentProject?.name || 'Dự án mặc định'}" (thêm mới ${addedCount}, cập nhật ${updatedCount}) dưới hạng mục "Nuôi cấy vi sinh khởi động".`,
      });
    } else {
      setStartupToast({
        ok: false,
        message:
          'Không thể lưu vào BOM Dự án do bộ nhớ trình duyệt đầy. Vui lòng xuất JSON dự phòng.',
      });
    }
  }, [currentProjectId, currentProject?.name, startupBomPreviewItems]);

  const handlePrintStartupPlan = useCallback(() => {
    openPrintModal(
      `Dự trù Vật tư & Lộ trình Nuôi cấy Vi sinh (${stDays} ngày)`
    );
  }, [openPrintModal, stDays]);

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
            bù kiềm (NaHCO₃/Na₂CO₃/NaOH/Vôi), rửa màng MBR (MC/RC), bơm định
            lượng và lộ trình nuôi cấy vi sinh khởi động.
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

      {/* TAB 6: NUÔI CẤY VI SINH & KHỞI ĐỘNG */}
      {activeTab === 'microbe_startup' && (
        <div className="space-y-6">
          {/* Inline Toast sau khi đẩy BOM */}
          {startupToast && (
            <div
              role="status"
              className={`no-print print:hidden rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm ${
                startupToast.ok
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-red-500/40 bg-red-500/15 text-red-200'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {startupToast.ok ? (
                  <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-red-400 shrink-0 mt-0.5" />
                )}
                <span>{startupToast.message}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {startupToast.ok && (
                  <Link
                    to="/mua-sam"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 !text-white text-xs font-semibold transition-colors"
                  >
                    Mở BOM Dự án →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setStartupToast(null)}
                  aria-label="Đóng thông báo"
                  className="p-1.5 rounded-lg hover:bg-slate-800/60 text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* PHẦN NHẬP THÔNG SỐ NUÔI CẤY */}
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Thông số Bể Sinh học, Nguồn Giống &amp; Chế độ Nuôi cấy
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Thiết lập thông số bể, giống vi sinh và dinh dưỡng ({stRatioLabel}) để lập dự trù vật tư và lộ trình khởi động {stDays} ngày.
                </p>
              </div>
              <div className="no-print print:hidden flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStartup((p) => ({
                      ...p,
                      qDesignM3d:
                        designQAvgM3d > 0
                          ? Number(designQAvgM3d.toFixed(1))
                          : p.qDesignM3d,
                      inBodMgL:
                        Number(bioQuality?.bodIn) > 0
                          ? Number(bioQuality.bodIn)
                          : p.inBodMgL,
                    }));
                  }}
                  disabled={designQAvgM3d <= 0}
                  title="Đồng bộ Q thiết kế và BOD vào từ cấu hình dự án"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-500/35 text-xs font-semibold text-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Đồng bộ thiết kế ({Number(designQAvgM3d || 0).toFixed(0)} m³/ng)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintStartupPlan}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>In Lộ trình A4</span>
                </button>
              </div>
            </div>

            {/* Nhóm 1A: Hệ thống, Bể, Lưu lượng, Thời gian khởi động */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="st-system"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Loại hệ thống sinh học
                </label>
                <select
                  id="st-system"
                  value={stSystem}
                  onChange={(e) =>
                    setStartup((p) => ({ ...p, systemType: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="aerobic">
                    Hiếu khí (Aerotank/SBR/MBBR/MBR — 100:5:1)
                  </option>
                  <option value="anaerobic">
                    Kỵ khí UASB (COD:N:P = 350:5:1)
                  </option>
                </select>
                <p className="mt-1.5 text-xs text-slate-400">
                  Tỷ lệ dinh dưỡng chuẩn: {stRatioLabel}
                </p>
              </div>

              <NumberField
                id="st-tankvol"
                label="Thể tích bể sinh học nuôi cấy"
                unit="m³"
                value={startup.tankVolM3}
                min={1}
                max={50000}
                step={5}
                onChange={(v) => setStartup((p) => ({ ...p, tankVolM3: v }))}
                helperText="Tổng thể tích hữu ích ngăn bể cần nuôi cấy"
              />

              <NumberField
                id="st-qdesign"
                label="Lưu lượng nước thải thiết kế"
                unit="m³/ngày"
                value={startup.qDesignM3d}
                min={0}
                max={100000}
                step={5}
                onChange={(v) => setStartup((p) => ({ ...p, qDesignM3d: v }))}
                helperText="Dùng để tính tải nạp từng giai đoạn (25% → 100%)"
              />

              <div>
                <span className="block text-sm font-medium text-slate-200 mb-2">
                  Thời gian lộ trình khởi động
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[14, 21, 30].map((days) => {
                    const selected = stDays === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setStartup((p) => ({ ...p, startupDays: days }))
                        }
                        className={`min-h-[44px] rounded-lg border text-sm font-semibold font-mono transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {days} ngày
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Tự động chia 4 giai đoạn tăng tải &amp; tổng hợp hóa chất
                </p>
              </div>
            </div>

            {/* Nhóm 1B: Nguồn giống vi sinh */}
            <div className="pt-2 border-t border-slate-700/60 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div>
                  <label
                    htmlFor="st-seedtype"
                    className="block text-sm font-medium text-slate-200 mb-2"
                  >
                    Nguồn giống vi sinh cấy ban đầu
                  </label>
                  <select
                    id="st-seedtype"
                    value={stSeedType}
                    onChange={(e) =>
                      setStartup((p) => ({ ...p, seedType: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="liquid_sludge">
                      Bùn vi sinh lỏng (xe bồn / trạm khác)
                    </option>
                    <option value="cake_sludge">
                      Bùn vi sinh ép / bùn bánh (máy ép bùn)
                    </option>
                    <option value="commercial_bio">
                      Men vi sinh công nghiệp (bột / lỏng)
                    </option>
                  </select>
                </div>

                {stSeedType === 'liquid_sludge' && (
                  <>
                    <NumberField
                      id="st-seed-mlss"
                      label="Nồng độ MLSS bùn giống"
                      unit="mg/L"
                      value={startup.seedMlssMgL}
                      min={1000}
                      max={30000}
                      step={500}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, seedMlssMgL: v }))
                      }
                      helperText="Thường 6.000 – 12.000 mg/L (bùn lắng/nén)"
                    />
                    <NumberField
                      id="st-target-mlss"
                      label="MLSS mục tiêu sau cấy"
                      unit="mg/L"
                      value={startup.targetMlssMgL}
                      min={500}
                      max={15000}
                      step={250}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, targetMlssMgL: v }))
                      }
                      helperText="Khởi động hiếu khí thường 1.500 – 2.500 mg/L"
                    />
                  </>
                )}

                {stSeedType === 'cake_sludge' && (
                  <>
                    <NumberField
                      id="st-cake-moist"
                      label="Độ ẩm bùn ép / bùn bánh"
                      unit="%"
                      value={startup.cakeMoisturePct}
                      min={50}
                      max={95}
                      step={1}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, cakeMoisturePct: v }))
                      }
                      helperText="Bùn ép khung bản / băng tải thường 80 – 88%"
                    />
                    <NumberField
                      id="st-target-mlss-cake"
                      label="MLSS mục tiêu sau cấy"
                      unit="mg/L"
                      value={startup.targetMlssMgL}
                      min={500}
                      max={15000}
                      step={250}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, targetMlssMgL: v }))
                      }
                      helperText="Lượng chất khô cần thiết để đạt MLSS ban đầu"
                    />
                  </>
                )}

                {stSeedType === 'commercial_bio' && (
                  <>
                    <div>
                      <label
                        htmlFor="st-biounit"
                        className="block text-sm font-medium text-slate-200 mb-2"
                      >
                        Dạng men vi sinh (Đơn vị)
                      </label>
                      <select
                        id="st-biounit"
                        value={stBioUnit}
                        onChange={(e) =>
                          setStartup((p) => ({ ...p, bioUnit: e.target.value }))
                        }
                        className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="g">Men bột (g / m³ bể)</option>
                        <option value="mL">Men lỏng (mL / m³ bể)</option>
                      </select>
                    </div>
                    <NumberField
                      id="st-bio-init"
                      label="Liều cấy ban đầu (Ngày 1)"
                      unit={`${stBioUnit}/m³`}
                      value={startup.bioInitDose}
                      min={1}
                      max={2000}
                      step={10}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, bioInitDose: v }))
                      }
                      helperText="Theo hướng dẫn NSX (thường 50 – 150)"
                    />
                    <NumberField
                      id="st-bio-maint"
                      label="Liều bổ sung duy trì / ngày"
                      unit={`${stBioUnit}/m³`}
                      value={startup.bioMaintDose}
                      min={0}
                      max={500}
                      step={5}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, bioMaintDose: v }))
                      }
                      helperText={`Bổ sung trong ${stBioMaintDays} ngày tiếp theo`}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Nhóm 1C: Chế độ cấp dinh dưỡng & Hóa chất C - N - P */}
            <div className="pt-2 border-t border-slate-700/60 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div>
                  <label
                    htmlFor="st-feedmode"
                    className="block text-sm font-medium text-slate-200 mb-2"
                  >
                    Chế độ cấp dinh dưỡng
                  </label>
                  <select
                    id="st-feedmode"
                    value={stFeedMode}
                    onChange={(e) =>
                      setStartup((p) => ({ ...p, feedMode: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="synthetic">
                      Nuôi mồi (Mật rỉ + Phân bón theo tải F/M)
                    </option>
                    <option value="wastewater_supplement">
                      Nước thải thực tế + Bổ sung C/N/P thiếu hụt
                    </option>
                  </select>
                </div>

                {stIsAerobic ? (
                  <NumberField
                    id="st-fm"
                    label="Tải trọng mồi F/M (100%)"
                    unit="kg/kg·ng"
                    value={startup.fmTarget}
                    min={0.02}
                    max={0.6}
                    step={0.05}
                    onChange={(v) => setStartup((p) => ({ ...p, fmTarget: v }))}
                    helperText="Gợi ý khởi động: 0,10 – 0,20 kg BOD/kg MLSS·ngày"
                  />
                ) : (
                  <NumberField
                    id="st-olr"
                    label="Tải trọng hữu cơ OLR (100%)"
                    unit="kg COD/m³·ng"
                    value={startup.anaerobicOlrTarget}
                    min={0.1}
                    max={5.0}
                    step={0.1}
                    onChange={(v) =>
                      setStartup((p) => ({ ...p, anaerobicOlrTarget: v }))
                    }
                    helperText="Gợi ý khởi động UASB: 0,2 – 0,5 kg COD/m³·ngày"
                  />
                )}

                {stSeedType === 'commercial_bio' && stIsAerobic && (
                  <NumberField
                    id="st-target-mlss-bio"
                    label="MLSS giả định tính tải mồi"
                    unit="mg/L"
                    value={startup.targetMlssMgL}
                    min={500}
                    max={10000}
                    step={250}
                    onChange={(v) =>
                      setStartup((p) => ({ ...p, targetMlssMgL: v }))
                    }
                    helperText="Dùng để quy đổi lượng BOD mồi theo F/M"
                  />
                )}

                <div>
                  <label
                    htmlFor="st-carbonsrc"
                    className="block text-sm font-medium text-slate-200 mb-2"
                  >
                    Nguồn Carbon bổ sung
                  </label>
                  <select
                    id="st-carbonsrc"
                    value={stCarbonSource.id}
                    onChange={(e) => {
                      const next =
                        STARTUP_CARBON_SOURCES[e.target.value] ||
                        STARTUP_CARBON_SOURCES.molasses;
                      setStartup((p) => ({
                        ...p,
                        carbonSource: next.id,
                        molassesBodGKg:
                          next.id === 'custom'
                            ? p.molassesBodGKg
                            : next.defaultBodGKg,
                      }));
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {Object.values(STARTUP_CARBON_SOURCES).map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.label}
                      </option>
                    ))}
                  </select>
                </div>

                <NumberField
                  id="st-carbon-val"
                  label={`Hàm lượng ${stOrgLabel} nguồn Carbon`}
                  unit={`g ${stOrgLabel}/kg`}
                  value={startup.molassesBodGKg}
                  min={50}
                  max={1500}
                  step={50}
                  onChange={(v) =>
                    setStartup((p) => ({ ...p, molassesBodGKg: v }))
                  }
                  helperText="Mật rỉ ~550 g BOD/kg (~750–800 g COD/kg); Glucose ~700"
                />

                <div>
                  <label
                    htmlFor="st-psrc"
                    className="block text-sm font-medium text-slate-200 mb-2"
                  >
                    Nguồn Lân (P) — Đạm dùng Urê 46%N
                  </label>
                  <select
                    id="st-psrc"
                    value={stPSource}
                    onChange={(e) =>
                      setStartup((p) => ({ ...p, pSource: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="dap">
                      Phân DAP (20% P + 18% N — tự trừ chéo Đạm)
                    </option>
                    <option value="super_p">
                      Supe Lân (7% P, 0% N)
                    </option>
                  </select>
                </div>

                {stFeedMode === 'wastewater_supplement' && (
                  <>
                    <NumberField
                      id="st-in-org"
                      label={`${stOrgLabel} nước thải đầu vào`}
                      unit="mg/L"
                      value={startup.inBodMgL}
                      min={0}
                      max={10000}
                      step={20}
                      onChange={(v) =>
                        setStartup((p) => ({ ...p, inBodMgL: v }))
                      }
                      helperText="Nếu thấp hơn tải mồi sẽ tự tính bù Carbon"
                    />
                    <NumberField
                      id="st-in-n"
                      label="Nitơ tổng sẵn có (N_vào)"
                      unit="mg/L"
                      value={startup.inNMgL}
                      min={0}
                      max={500}
                      step={1}
                      onChange={(v) => setStartup((p) => ({ ...p, inNMgL: v }))}
                    />
                    <NumberField
                      id="st-in-p"
                      label="Photpho sẵn có (P_vào)"
                      unit="mg/L"
                      value={startup.inPMgL}
                      min={0}
                      max={100}
                      step={0.5}
                      onChange={(v) => setStartup((p) => ({ ...p, inPMgL: v }))}
                    />
                  </>
                )}
              </div>
            </div>
          </section>

          {/* KHỐI 1: TỔNG HỢP VẬT TƯ KHỞI ĐỘNG (CẦN CHUẨN BỊ MUA) */}
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900 print:break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  2. Dự trù Vật tư Nuôi cấy Khởi động (Cả đợt {stDays} ngày)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tổng hợp khối lượng giống vi sinh và dinh dưỡng C–N–P cộng dồn
                  theo đúng 4 giai đoạn tăng tải để chủ đầu tư đặt mua một lần.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStartupBomModalOpen(true)}
                disabled={startupBomPreviewItems.length === 0}
                className="no-print print:hidden inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 !text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                <ShoppingCart className="h-4 w-4 shrink-0" />
                <span>Đẩy vật tư nuôi cấy sang BOM Dự án</span>
              </button>
            </div>

            {/* 4 Thẻ KPI Vật tư */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Giống vi sinh cần mua
                  </span>
                  <Sprout className="h-4 w-4 text-emerald-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {stSeedSummary.valueText}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {stSeedSummary.subText}
                </p>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-4 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Tổng {stCarbonSource.shortName}
                  </span>
                  <Beaker className="h-4 w-4 text-amber-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                  {Number(stTotalMolassesKg || 0).toFixed(1)}{' '}
                  <span className="text-sm font-semibold">kg</span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Mức 100% tải: {Number(stDaily100.molassesKgDay || 0).toFixed(1)}{' '}
                  kg/ngày ({Number(stDaily100.reqOrgSuppKg || 0).toFixed(1)} kg{' '}
                  {stOrgLabel} bù)
                </p>
              </div>

              <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-4 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                    Tổng Phân Urê (46% N)
                  </span>
                  <FlaskConical className="h-4 w-4 text-sky-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl font-extrabold text-sky-300 tabular-nums">
                  {Number(stTotalUreKg || 0).toFixed(1)}{' '}
                  <span className="text-sm font-semibold">kg</span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Mức 100% tải: {Number(stDaily100.ureKgDay || 0).toFixed(2)}{' '}
                  kg/ngày
                  {stPSource === 'dap'
                    ? ` (đã trừ ${Number(stDaily100.nFromDapKg || 0).toFixed(2)} kg N từ DAP)`
                    : ''}
                </p>
              </div>

              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 space-y-1.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Tổng {stPChemShort} cả đợt
                  </span>
                  <Droplets className="h-4 w-4 text-emerald-400 shrink-0" />
                </div>
                <div className="font-mono text-2xl font-extrabold text-slate-100 tabular-nums">
                  {Number(stTotalPChemKg || 0).toFixed(1)}{' '}
                  <span className="text-sm font-semibold text-slate-300">kg</span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Mức 100% tải: {Number(stDaily100.pChemKgDay || 0).toFixed(2)}{' '}
                  kg/ngày ({stPSource === 'dap' ? '20% P, 18% N' : '7% P'})
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-sky-200 leading-relaxed print:bg-transparent print:border-gray-400 print:text-gray-900 print:break-inside-avoid">
              <Info className="h-4 w-4 sm:h-5 sm:w-5 text-sky-400 shrink-0 mt-0.5 print:text-gray-900" />
              <div className="min-w-0 flex-1">
                <span className="font-semibold">Tóm tắt cơ sở tính: </span>
                <span>
                  Hệ thống {stIsAerobic ? 'Hiếu khí' : 'Kỵ khí UASB'} ({stRatioLabel}) · Bể{' '}
                  {Number(stTankVol || 0).toLocaleString('vi-VN')} m³ · Q thiết kế{' '}
                  {Number(stQDesign || 0).toLocaleString('vi-VN')} m³/ngày · Tải hữu cơ đỉnh{' '}
                  {Number(stDaily100.totalOrgKg || 0).toFixed(1)} kg {stOrgLabel}/ngày.
                  {stFeedMode === 'wastewater_supplement'
                    ? ` Đang trừ sẵn dinh dưỡng nước thải đầu vào (${stOrgLabel} ${stInOrg}, N ${stInN}, P ${stInP} mg/L).`
                    : ' Đang tính theo chế độ nuôi mồi hoàn toàn bằng Carbon & phân bón.'}
                </span>
              </div>
            </div>
          </section>

          {/* KHỐI 2: BẢNG LỘ TRÌNH & CÁCH THỨC NUÔI CẤY TỪNG GIAI ĐOẠN */}
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-4 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-emerald-500 shrink-0" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">
                    3. Lộ trình &amp; Hướng dẫn Nuôi cấy Vi sinh ({stDays} ngày — 4 Giai đoạn)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tăng tải từng bước 20–30% → 50% → 75% → 100%, in khổ A4 dán tại nhà điều hành cho công nhân thực hiện.
                  </p>
                </div>
              </div>
              <ViewModeToggle
                viewMode={startupViewMode}
                setViewMode={setStartupViewMode}
              />
            </div>

            {/* Bảng Lộ trình (Luôn hiện khi in A4 kể cả đang chọn dạng Thẻ trên màn hình) */}
            <div
              className={`${
                startupViewMode === 'table' ? 'block' : 'hidden print:block'
              } overflow-x-auto w-full rounded-lg border border-slate-700/80 print:overflow-visible print:border-gray-300`}
            >
              <table className="w-full min-w-[820px] text-left border-collapse text-sm print:min-w-0 print:w-full print:text-xs print:text-gray-900">
                <thead>
                  <tr className="bg-slate-900/90 text-xs font-medium text-slate-400 border-b border-slate-700/80">
                    <th className="py-3 px-3.5 w-[13%]">Giai đoạn</th>
                    <th className="py-3 px-3.5 w-[13%]">Lưu lượng nạp</th>
                    <th className="py-3 px-3.5 w-[20%]">
                      Dinh dưỡng / ngày (kg)
                    </th>
                    <th className="py-3 px-3.5 w-[18%]">Thông số kiểm soát</th>
                    <th className="py-3 px-3.5 w-[36%]">
                      Cách thức &amp; Thao tác thực hiện
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {stPhases.map((ph) => (
                    <tr
                      key={ph.stage}
                      className="hover:bg-slate-900/40 align-top print:break-inside-avoid"
                    >
                      <td className="py-3 px-3.5">
                        <div className="font-semibold text-slate-100">
                          {ph.label}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 font-mono">
                          ({ph.daysCount} ngày)
                        </div>
                      </td>
                      <td className="py-3 px-3.5 font-mono tabular-nums">
                        <div className="font-semibold text-emerald-400">
                          {ph.flowPctText} Q
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">
                          ≈ {Number(ph.daily.qFlowM3d || 0).toFixed(1)} m³/ngày
                        </div>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs tabular-nums space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            {stCarbonSource.shortName}:
                          </span>
                          <span className="font-semibold text-amber-300">
                            {Number(ph.daily.molassesKgDay || 0).toFixed(1)} kg/ng
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Urê (46%N):</span>
                          <span className="font-semibold text-sky-300">
                            {Number(ph.daily.ureKgDay || 0).toFixed(2)} kg/ng
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">{stPChemShort}:</span>
                          <span className="font-semibold text-emerald-400">
                            {Number(ph.daily.pChemKgDay || 0).toFixed(2)} kg/ng
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-200 leading-relaxed">
                        {ph.controls}
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-300 leading-relaxed">
                        {ph.steps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Chế độ hiển thị Thẻ trên màn hình (ẩn khi in để luôn dùng bảng A4 chuẩn) */}
            {startupViewMode === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:hidden">
                {stPhases.map((ph) => (
                  <div
                    key={ph.stage}
                    className="bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/70">
                      <div>
                        <h3 className="text-sm font-bold text-slate-100">
                          {ph.label}
                        </h3>
                        <span className="text-xs text-slate-400 font-mono">
                          Thời lượng: {ph.daysCount} ngày
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 font-mono text-xs font-bold text-emerald-400 tabular-nums">
                        {ph.flowPctText} ({Number(ph.daily.qFlowM3d || 0).toFixed(1)} m³/ng)
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 p-2">
                        <div className="text-[11px] text-slate-400 truncate">
                          {stCarbonSource.shortName}
                        </div>
                        <div className="font-mono text-xs font-bold text-amber-300 tabular-nums mt-0.5">
                          {Number(ph.daily.molassesKgDay || 0).toFixed(1)} kg/ng
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 p-2">
                        <div className="text-[11px] text-slate-400">Urê</div>
                        <div className="font-mono text-xs font-bold text-sky-300 tabular-nums mt-0.5">
                          {Number(ph.daily.ureKgDay || 0).toFixed(2)} kg/ng
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 p-2">
                        <div className="text-[11px] text-slate-400">
                          {stPChemShort}
                        </div>
                        <div className="font-mono text-xs font-bold text-emerald-400 tabular-nums mt-0.5">
                          {Number(ph.daily.pChemKgDay || 0).toFixed(2)} kg/ng
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-800/60 border border-slate-700/60 px-3 py-2 text-xs text-slate-200">
                      <span className="font-semibold text-emerald-400">
                        Kiểm soát:{' '}
                      </span>
                      {ph.controls}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      <span className="font-semibold text-slate-100">
                        Thao tác:{' '}
                      </span>
                      {ph.steps}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODAL XÁC NHẬN ĐẨY VẬT TƯ NUÔI CẤY SANG BOM DỰ ÁN */}
      {startupBomModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="startup-bom-modal-title"
            onClick={() => setStartupBomModalOpen(false)}
            className="no-print print:hidden fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[88dvh] sm:max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 shrink-0">
                <h2
                  id="startup-bom-modal-title"
                  className="text-base font-bold text-slate-100 flex items-center gap-2"
                >
                  <ShoppingCart className="h-5 w-5 text-emerald-400 shrink-0" />
                  <span>Xác nhận Đẩy vật tư Nuôi cấy sang BOM</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setStartupBomModalOpen(false)}
                  aria-label="Đóng hộp thoại"
                  className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">
                  Hệ thống sẽ đồng bộ{' '}
                  <strong className="text-emerald-400">
                    {startupBomPreviewItems.length} hạng mục vật tư
                  </strong>{' '}
                  vào <strong>Danh mục Mua sắm (BOM)</strong> của dự án{' '}
                  <strong className="text-slate-100">
                    &ldquo;{currentProject?.name || 'Dự án mặc định'}&rdquo;
                  </strong>{' '}
                  dưới hạng mục{' '}
                  <strong className="text-emerald-400">
                    &ldquo;Nuôi cấy vi sinh khởi động&rdquo;
                  </strong>
                  :
                </p>

                <div className="rounded-lg border border-slate-700/80 divide-y divide-slate-800 overflow-hidden">
                  {startupBomPreviewItems.map((item) => (
                    <div
                      key={item.id}
                      className="px-3.5 py-2.5 bg-slate-800/60 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100">
                          {item.name}
                        </div>
                        <div className="text-slate-400 mt-0.5">{item.specs}</div>
                      </div>
                      <span className="font-mono font-bold text-emerald-400 whitespace-nowrap shrink-0 tabular-nums">
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sticky bottom-0 z-20 flex items-center justify-end gap-2.5 bg-slate-900/90 backdrop-blur border-t border-slate-800 px-4 py-3 sm:px-5 sm:py-3.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setStartupBomModalOpen(false)}
                  className="cursor-pointer min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium text-slate-200 transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPushStartupBom}
                  className="cursor-pointer inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 !text-white text-sm font-semibold transition-colors"
                >
                  <ShoppingCart className="h-4 w-4 shrink-0" />
                  <span>Xác nhận đẩy vào BOM</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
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
