import { useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Cpu,
  Gauge,
  GitCommitHorizontal,
  Info,
  RotateCcw,
  Waves,
  Wind,
  Wrench,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import {
  CheckTable,
  NumberField,
  StatusBanner,
  roundUpToStep,
} from '../components/CalcPrimitives';
import EquipmentSelector from '../components/EquipmentSelector';
import { useProjectState } from '../hooks/useProjectState';

const MEP_EQUIPMENT_LABELS = {
  pipe: 'Tuyến Ống thủy lực',
  pump: 'Trạm Bơm công nghệ',
  hopper: 'Phễu thu bùn Inox',
  static_mixer: 'Bộ trộn tĩnh (Static Mixer)',
  eductor: 'Vòi khuấy Eductor',
  airlift: 'Hệ thống Bơm Airlift',
};

const MEP_TABS = [
  { id: 'pipe', label: 'Ống thủy lực', icon: GitCommitHorizontal },
  { id: 'pump', label: 'Bơm công nghệ', icon: Gauge },
  { id: 'hopper', label: 'Phễu thu bùn Inox', icon: Box },
  { id: 'static_mixer', label: 'Bộ trộn tĩnh', icon: Cpu },
  { id: 'eductor', label: 'Vòi khuấy Eductor', icon: Waves },
  { id: 'airlift', label: 'Bơm Airlift', icon: Wind },
];

const AIRLIFT_FLUID_TYPES = {
  water: {
    id: 'water',
    label: 'Nước thải loãng / Tuần hoàn nội bộ (K = 1,0)',
    shortLabel: 'Nước thải / Tuần hoàn',
    kFactor: 1.0,
  },
  ras: {
    id: 'ras',
    label: 'Bùn hoạt tính tuần hoàn RAS (K = 1,2)',
    shortLabel: 'Bùn tuần hoàn RAS',
    kFactor: 1.2,
  },
  was: {
    id: 'was',
    label: 'Bùn đặc / Xả bùn dư WAS (K = 1,35)',
    shortLabel: 'Bùn đặc / Xả bùn WAS',
    kFactor: 1.35,
  },
};

const AIRLIFT_FLUID_LIST = Object.values(AIRLIFT_FLUID_TYPES);
const AIRLIFT_RISER_SIZES_MM = [42, 49, 60, 76, 90, 114, 140, 168];
const AIRLIFT_AIR_SIZES_MM = [21, 27, 34, 42, 49, 60];

const selectAirliftPipe = (qM3h, sizesMm, maxVelMs) => {
  const qM3s = Math.max(0, Number(qM3h) || 0) / 3600;
  let chosen = null;

  for (const odMm of sizesMm) {
    const idMm = odMm * 0.9;
    const areaM2 = (Math.PI * Math.pow(idMm / 1000, 2)) / 4;
    const velMs = areaM2 > 0 ? qM3s / areaM2 : 0;
    chosen = {
      odMm,
      idMm,
      velMs,
      ok: velMs <= maxVelMs,
    };
    if (velMs <= maxVelMs) {
      break;
    }
  }

  return (
    chosen || {
      odMm: sizesMm[sizesMm.length - 1],
      idMm: sizesMm[sizesMm.length - 1] * 0.9,
      velMs: 0,
      ok: true,
    }
  );
};

// Quy chuẩn đường kính trong thực tế (mm) theo vật liệu thị trường
const PIPE_CATALOG = [
  { dn: 20, uPVC_ID: 21.2, sch10s_ID: 22.5, sch40s_ID: 20.9 },
  { dn: 25, uPVC_ID: 27.2, sch10s_ID: 27.9, sch40s_ID: 26.6 },
  { dn: 32, uPVC_ID: 34.0, sch10s_ID: 36.6, sch40s_ID: 35.1 },
  { dn: 40, uPVC_ID: 42.6, sch10s_ID: 42.8, sch40s_ID: 40.9 },
  { dn: 50, uPVC_ID: 53.6, sch10s_ID: 54.8, sch40s_ID: 52.5 },
  { dn: 65, uPVC_ID: 67.8, sch10s_ID: 66.9, sch40s_ID: 62.7 },
  { dn: 80, uPVC_ID: 81.4, sch10s_ID: 82.8, sch40s_ID: 77.9 },
  { dn: 100, uPVC_ID: 99.4, sch10s_ID: 108.2, sch40s_ID: 102.3 },
  { dn: 125, uPVC_ID: 126.6, sch10s_ID: 134.5, sch40s_ID: 128.2 },
  { dn: 150, uPVC_ID: 144.6, sch10s_ID: 161.5, sch40s_ID: 154.1 },
  { dn: 200, uPVC_ID: 203.4, sch10s_ID: 211.6, sch40s_ID: 202.7 },
  { dn: 250, uPVC_ID: 226.2, sch10s_ID: 264.6, sch40s_ID: 254.5 },
  { dn: 300, uPVC_ID: 285.0, sch10s_ID: 314.8, sch40s_ID: 304.8 },
  { dn: 350, uPVC_ID: 321.2, sch10s_ID: 346.0, sch40s_ID: 336.5 },
  { dn: 400, uPVC_ID: 361.8, sch10s_ID: 396.8, sch40s_ID: 387.3 },
  { dn: 500, uPVC_ID: 452.2, sch10s_ID: 496.9, sch40s_ID: 488.9 },
];

const STANDARD_MOTOR_KW = [
  0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3.0, 4.0, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37,
  45, 55, 75, 90, 110,
];

const getPipeIdMm = (dn, material) => {
  const row =
    PIPE_CATALOG.find((p) => p.dn === Number(dn)) || PIPE_CATALOG[7];
  if (material === 'Inox 304 SCH10S') return row.sch10s_ID;
  if (material === 'Inox 304 SCH40S') return row.sch40s_ID;
  return row.uPVC_ID;
};

const suggestMaterialByCondition = (fluidType, tempC, pressureBar) => {
  if (pressureBar >= 10 || fluidType === 'high_pressure_sludge') {
    return {
      material: 'Inox 304 SCH40S',
      reason:
        'Áp lực cao (≥ 10 bar) hoặc đường ống bùn chịu mài mòn: Bắt buộc dùng Inox 304 SCH40S.',
    };
  }
  if (tempC >= 55 || fluidType === 'hot_industrial') {
    return {
      material: 'Inox 304 SCH10S',
      reason:
        'Nhiệt độ cao (≥ 55°C) hoặc nước thải công nghiệp: Dùng Inox 304 SCH10S (uPVC bị biến dạng nhiệt).',
    };
  }
  if (fluidType === 'chemical') {
    return {
      material: pressureBar > 6 ? 'Inox 304 SCH10S' : 'uPVC',
      reason:
        'Đường ống châm hóa chất ăn mòn (Clo/NaOCl/Axit loãng): Khuyến nghị uPVC chịu ăn mòn (hoặc PVDF/Inox 316 nếu áp cao).',
    };
  }
  return {
    material: 'uPVC',
    reason:
      'Nước sạch / nước thải sinh hoạt nhiệt độ thường (< 45°C, < 6 bar): Dùng uPVC PN10 tối ưu chi phí.',
  };
};

// Tổn thất ma sát Hazen-Williams (m cột nước / 100 m ống)
const calcHazenWilliamsPer100m = (qM3s, idMm, cFactor = 140) => {
  const dM = idMm / 1000;
  if (qM3s <= 0 || dM <= 0) return 0;
  const s = 10.67 * Math.pow(qM3s / cFactor, 1.852) * Math.pow(dM, -4.87);
  return s * 100;
};

export default function MEPHydraulics() {
  const { globalQ, hydraulics } = useAppContext();
  const [activeTab, setActiveTab] = useState('pipe');

  // --- TAB 1: ỐNG THỦY LỰC ---
  const [pipe, setPipe] = useProjectState('mep_pipe', {
    flowSource: 'qMax', // qMax | qAvg | custom
    customFlowM3h: 60,
    targetVelMs: 1.2,
    fluidType: 'normal_water', // normal_water | hot_industrial | chemical | high_pressure_sludge
    tempC: 30,
    pressureBar: 3.5,
  });
  const [pipeOverride, setPipeOverride] = useProjectState('mep_pipeOverride', null); // { material, dn }

  // --- TAB 2: BƠM CÔNG NGHỆ ---
  const [pump, setPump] = useProjectState('mep_pump', {
    flowSource: 'qMax',
    customFlowM3h: 60,
    staticHeadM: 8.0,
    pipeLengthM: 45,
    localLossFactorPct: 25,
    suctionDn: 125,
    dischargeDn: 100,
    pipeMaterial: 'Inox 304 SCH10S',
    liquidDensity: 1010, // kg/m3
    pumpEffPct: 68,
    motorEffPct: 90,
  });

  // --- TAB 3: PHỄU THU BÙN INOX ---
  const [hopper, setHopper] = useProjectState('mep_hopper', {
    shape: 'Vuông', // Vuông | Chữ nhật | Tròn
    targetVolM3: 1.2,
    heightH: 1.5,
    outletSizeM: 0.15, // ống/cửa xả bùn 150 mm
    ratioLW: 1.5, // cho hình chữ nhật
    plateThicknessMm: 3.0,
  });
  const [hopperOv, setHopperOv] = useProjectState('mep_hopperOv', null);

  // --- TAB 4: BỘ TRỘN TĨNH & EDUCTOR ---
  const [eductor, setEductor] = useProjectState('mep_eductor', {
    // Phần 1: Static Mixer
    mixerFlowM3h: 60,
    mixerDn: 100,
    mixerMaterial: 'Inox 304 SCH10S',
    mixerElements: 6,
    // Phần 2: Tank Jet Eductor
    tankVolM3: 80,
    recircFlowM3h: 45,
    entrainmentRatio: 3.5, // 1 m3 động lực cuốn theo 3.5 m3 nước bể
    numEductors: 4,
    nozzleDiaMm: 22,
  });

  // --- TAB 5: TÍNH TOÁN BƠM AIRLIFT ---
  const [airlift, setAirlift] = useProjectState('mep_airlift', {
    qLiquidM3h: 5,
    submergenceM: 2.8,
    liftM: 0.8,
    fluidType: 'water', // water | ras | was
    headLossM: 0.5,
  });

  // === CALCULATIONS: 1. ỐNG THỦY LỰC ===
  const qPipeM3h =
    pipe.flowSource === 'qMax'
      ? hydraulics.qMaxHour
      : pipe.flowSource === 'qAvg'
      ? hydraulics.qHour
      : Math.max(0, Number(pipe.customFlowM3h) || 0);
  const qPipeM3s = qPipeM3h / 3600;
  const dInReqMm =
    pipe.targetVelMs > 0
      ? Math.sqrt((4 * qPipeM3s) / (Math.PI * pipe.targetVelMs)) * 1000
      : 0;

  const matSuggestion = suggestMaterialByCondition(
    pipe.fluidType,
    pipe.tempC,
    pipe.pressureBar
  );
  const activeMaterial = pipeOverride?.material ?? matSuggestion.material;

  const recommendedPipeRow =
    PIPE_CATALOG.find(
      (row) => getPipeIdMm(row.dn, activeMaterial) >= dInReqMm
    ) || PIPE_CATALOG[PIPE_CATALOG.length - 1];

  const activeDn = pipeOverride?.dn ?? recommendedPipeRow.dn;
  const activeIdMm = getPipeIdMm(activeDn, activeMaterial);
  const activeAreaM2 = (Math.PI * Math.pow(activeIdMm / 1000, 2)) / 4;
  // KIỂM TRA NGƯỢC ỐNG BẮT BUỘC
  const pipeVelActual = activeAreaM2 > 0 ? qPipeM3s / activeAreaM2 : 0;
  const pipeHeadLossPer100m = calcHazenWilliamsPer100m(
    qPipeM3s,
    activeIdMm,
    activeMaterial === 'uPVC' ? 140 : 130
  );

  const isPipeVelMinOk = qPipeM3h > 0 && pipeVelActual >= 0.6;
  const isPipeVelMaxOk = qPipeM3h > 0 && pipeVelActual <= 2.5;
  const isPipeTempMatOk = !(pipe.tempC >= 55 && activeMaterial === 'uPVC');
  const isPipeAllOk = isPipeVelMinOk && isPipeVelMaxOk && isPipeTempMatOk;

  // === CALCULATIONS: 2. BƠM CÔNG NGHỆ ===
  const qPumpM3h =
    pump.flowSource === 'qMax'
      ? hydraulics.qMaxHour
      : pump.flowSource === 'qAvg'
      ? hydraulics.qHour
      : Math.max(0, Number(pump.customFlowM3h) || 0);
  const qPumpM3s = qPumpM3h / 3600;

  const sucIdMm = getPipeIdMm(pump.suctionDn, pump.pipeMaterial);
  const disIdMm = getPipeIdMm(pump.dischargeDn, pump.pipeMaterial);
  const sucVelActual =
    sucIdMm > 0
      ? qPumpM3s / ((Math.PI * Math.pow(sucIdMm / 1000, 2)) / 4)
      : 0;
  const disVelActual =
    disIdMm > 0
      ? qPumpM3s / ((Math.PI * Math.pow(disIdMm / 1000, 2)) / 4)
      : 0;

  const frictionLoss100m = calcHazenWilliamsPer100m(
    qPumpM3s,
    disIdMm,
    pump.pipeMaterial === 'uPVC' ? 140 : 130
  );
  const frictionLossTotalM = (frictionLoss100m * pump.pipeLengthM) / 100;
  const localLossM =
    frictionLossTotalM * (Math.max(0, pump.localLossFactorPct) / 100);
  const totalDynamicHeadM =
    pump.staticHeadM + frictionLossTotalM + localLossM;

  const hydraulicPowerKw =
    (pump.liquidDensity * 9.81 * qPumpM3s * totalDynamicHeadM) / 1000;
  const shaftPowerKw =
    pump.pumpEffPct > 0 ? hydraulicPowerKw / (pump.pumpEffPct / 100) : 0;
  const requiredMotorKw =
    pump.motorEffPct > 0
      ? (shaftPowerKw * 1.15) / (pump.motorEffPct / 100)
      : 0;
  const selectedMotorKw =
    STANDARD_MOTOR_KW.find((kw) => kw >= requiredMotorKw) ||
    STANDARD_MOTOR_KW[STANDARD_MOTOR_KW.length - 1];

  const isSucVelOk = qPumpM3h > 0 && sucVelActual <= 1.5;
  const isDisVelOk =
    qPumpM3h > 0 && disVelActual >= 0.6 && disVelActual <= 2.5;
  const isPumpAllOk = isSucVelOk && isDisVelOk;

  // === CALCULATIONS: 3. PHỄU THU BÙN INOX ===
  // Nội suy kích thước lý thuyết miệng trên từ V_target và H
  const hHopperTheo = hopper.heightH;
  const bOut = hopper.outletSizeM;
  // Giải đơn giản miệng trên để đạt V_target
  const solveTopDimension = (targetV, h, outSize, shapeType, ratioLW) => {
    if (targetV <= 0 || h <= 0) return outSize + 0.5;
    let low = outSize + 0.1;
    let high = 20;
    for (let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      let v = 0;
      if (shapeType === 'Tròn') {
        v =
          ((Math.PI * h) / 12) *
          (mid * mid + mid * outSize + outSize * outSize);
      } else if (shapeType === 'Vuông') {
        const a1 = mid * mid;
        const a2 = outSize * outSize;
        v = (h / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
      } else {
        const lTop = mid * ratioLW;
        const a1 = lTop * mid;
        const a2 = outSize * outSize;
        v = (h / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
      }
      if (v < targetV) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  };

  const hopTopWTheo = solveTopDimension(
    hopper.targetVolM3,
    hHopperTheo,
    bOut,
    hopper.shape,
    hopper.ratioLW
  );
  const hopTopLTheo =
    hopper.shape === 'Chữ nhật'
      ? hopTopWTheo * hopper.ratioLW
      : hopTopWTheo;

  const activeHopD = hopperOv?.d ?? roundUpToStep(hopTopWTheo, 0.1);
  const activeHopA = hopperOv?.a ?? roundUpToStep(hopTopWTheo, 0.1);
  const activeHopL = hopperOv?.l ?? roundUpToStep(hopTopLTheo, 0.1);
  const activeHopW = hopperOv?.w ?? roundUpToStep(hopTopWTheo, 0.1);
  const activeHopOut = hopperOv?.out ?? bOut;
  const activeHopH = hopperOv?.h ?? hHopperTheo;

  let hopVolActual = 0;
  let hopSurfaceM2 = 0;
  let hopSlopeDeg = 0;

  if (hopper.shape === 'Tròn') {
    hopVolActual =
      ((Math.PI * activeHopH) / 12) *
      (activeHopD * activeHopD +
        activeHopD * activeHopOut +
        activeHopOut * activeHopOut);
    const dr = Math.abs(activeHopD - activeHopOut) / 2;
    const slant = Math.sqrt(dr * dr + activeHopH * activeHopH);
    hopSurfaceM2 = Math.PI * ((activeHopD + activeHopOut) / 2) * slant;
    hopSlopeDeg =
      dr > 0 ? (Math.atan(activeHopH / dr) * 180) / Math.PI : 90;
  } else if (hopper.shape === 'Vuông') {
    const a1 = activeHopA * activeHopA;
    const a2 = activeHopOut * activeHopOut;
    hopVolActual = (activeHopH / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
    const dx = Math.abs(activeHopA - activeHopOut) / 2;
    const slant = Math.sqrt(dx * dx + activeHopH * activeHopH);
    hopSurfaceM2 = 4 * ((activeHopA + activeHopOut) / 2) * slant;
    hopSlopeDeg =
      dx > 0 ? (Math.atan(activeHopH / dx) * 180) / Math.PI : 90;
  } else {
    const a1 = activeHopL * activeHopW;
    const a2 = activeHopOut * activeHopOut;
    hopVolActual = (activeHopH / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
    const dxL = Math.abs(activeHopL - activeHopOut) / 2;
    const dxW = Math.abs(activeHopW - activeHopOut) / 2;
    const slantL = Math.sqrt(dxW * dxW + activeHopH * activeHopH);
    const slantW = Math.sqrt(dxL * dxL + activeHopH * activeHopH);
    hopSurfaceM2 =
      2 * (((activeHopL + activeHopOut) / 2) * slantL) +
      2 * (((activeHopW + activeHopOut) / 2) * slantW);
    const maxRun = Math.max(dxL, dxW);
    hopSlopeDeg =
      maxRun > 0 ? (Math.atan(activeHopH / maxRun) * 180) / Math.PI : 90;
  }

  // Khối lượng tấm Inox 304 (tỷ trọng 7930 kg/m3, cộng 8% bích & gân tăng cứng)
  const hopInoxMassKg =
    hopSurfaceM2 * (hopper.plateThicknessMm / 1000) * 7930 * 1.08;
  const isHopVolOk = hopVolActual >= hopper.targetVolM3;
  const isHopSlopeOk = hopSlopeDeg >= 55;
  const isHopAllOk = isHopVolOk && isHopSlopeOk;

  // === CALCULATIONS: 4. BỘ TRỘN TĨNH (STATIC MIXER) ===
  const qMixM3s = Math.max(0, Number(eductor.mixerFlowM3h) || 0) / 3600;
  const mixElementsCount = Math.max(0, Number(eductor.mixerElements) || 0);
  const mixIdMm = getPipeIdMm(eductor.mixerDn, eductor.mixerMaterial);
  const mixAreaM2 = (Math.PI * Math.pow(mixIdMm / 1000, 2)) / 4;
  const mixVelMs = mixAreaM2 > 0 ? qMixM3s / mixAreaM2 : 0;
  // Tổn thất áp qua bộ trộn tĩnh xoắn (K_element ~ 1.8 * rho * v^2 / 2)
  const mixDeltaPPa =
    mixElementsCount * 1.8 * 0.5 * 1000 * mixVelMs * mixVelMs;
  const mixDeltaPM = mixDeltaPPa / 9810;
  const mixLengthM = (mixIdMm / 1000) * 1.5 * mixElementsCount;
  const mixTimeSec = mixVelMs > 0 ? mixLengthM / mixVelMs : 0;
  // Gradient vận tốc trộn G = sqrt(P / (mu * V)) = sqrt((Q * dP) / (mu * Q * tau)) = sqrt(dP / (mu * tau))
  const mixGSec =
    mixTimeSec > 0 ? Math.sqrt(mixDeltaPPa / (0.001 * mixTimeSec)) : 0;

  const isMixVelOk = mixVelMs >= 0.6 && mixVelMs <= 2.5;
  const isMixGOk = mixGSec >= 500;
  const isStaticMixerAllOk = isMixVelOk && isMixGOk;

  // === CALCULATIONS: 5. VÒI KHUẤY EDUCTOR ===
  const eductorTankVolM3 = Math.max(0, Number(eductor.tankVolM3) || 0);
  const eductorEntrainment = Math.max(0, Number(eductor.entrainmentRatio) || 0);
  const eductorCount = Math.max(0, Number(eductor.numEductors) || 0);
  const eductorNozzleDiaMm = Math.max(0, Number(eductor.nozzleDiaMm) || 0);
  const qEductorMotiveTotalM3h = Math.max(0, Number(eductor.recircFlowM3h) || 0);
  const qEductorEffectiveM3h =
    qEductorMotiveTotalM3h * (1 + eductorEntrainment);
  const tankTurnoverPerHour =
    eductorTankVolM3 > 0 ? qEductorEffectiveM3h / eductorTankVolM3 : 0;
  const qOneNozzleM3h =
    eductorCount > 0 ? qEductorMotiveTotalM3h / eductorCount : 0;
  const qOneNozzleM3s = qOneNozzleM3h / 3600;
  const nozzleAreaM2 =
    (Math.PI * Math.pow(eductorNozzleDiaMm / 1000, 2)) / 4;
  const nozzleVelMs = nozzleAreaM2 > 0 ? qOneNozzleM3s / nozzleAreaM2 : 0;

  const isEductorTurnoverOk = tankTurnoverPerHour >= 1.5;
  const isNozzleVelOk = nozzleVelMs >= 6.0 && nozzleVelMs <= 18.0;
  const isEductorOnlyAllOk = isEductorTurnoverOk && isNozzleVelOk;

  // === CALCULATIONS: 5. TÍNH TOÁN BƠM AIRLIFT ===
  const alQLiquidM3h = Math.max(0, Number(airlift.qLiquidM3h) || 0);
  const alSubmergenceM = Math.max(0, Number(airlift.submergenceM) || 0);
  const alLiftM = Math.max(0, Number(airlift.liftM) || 0);
  const alHeadLossM = Math.max(0, Number(airlift.headLossM) || 0);
  const alFluid =
    AIRLIFT_FLUID_TYPES[airlift.fluidType] || AIRLIFT_FLUID_TYPES.water;

  const alTotalHeightM = alSubmergenceM + alLiftM;
  const alSubmergenceRatioPct =
    alTotalHeightM > 0 ? (alSubmergenceM / alTotalHeightM) * 100 : 0;

  const alCoeffC =
    alSubmergenceRatioPct >= 75
      ? 10.5
      : alSubmergenceRatioPct >= 70
      ? 10.0
      : alSubmergenceRatioPct >= 65
      ? 9.5
      : alSubmergenceRatioPct >= 60
      ? 9.0
      : alSubmergenceRatioPct >= 50
      ? 8.0
      : 7.0;

  const alLogTerm =
    alSubmergenceM > 0 ? Math.log10((alSubmergenceM + 10.33) / 10.33) : 0;
  const alAirWaterRatio =
    alLogTerm > 0 && alSubmergenceM > 0
      ? (alLiftM / (alCoeffC * alLogTerm)) * alFluid.kFactor
      : 0;

  const alQAirM3h = alQLiquidM3h * alAirWaterRatio;
  const alQAirLmin = (alQAirM3h * 1000) / 60;

  const alPMinM = alSubmergenceM + alHeadLossM;
  const alPMinKpa = alPMinM * 9.81;
  const alPMinBar = alPMinM * 0.0981;

  const alRiserPipe = selectAirliftPipe(
    alQLiquidM3h,
    AIRLIFT_RISER_SIZES_MM,
    1.2
  );
  const alAirPipe = selectAirliftPipe(alQAirM3h, AIRLIFT_AIR_SIZES_MM, 15);

  const alSubmergenceStatus =
    alSubmergenceRatioPct >= 65
      ? 'optimal'
      : alSubmergenceRatioPct >= 55
      ? 'moderate'
      : 'low';

  const alSubmergenceMessage =
    alSubmergenceStatus === 'optimal'
      ? 'Tối ưu, hiệu suất bơm cao, tiết kiệm khí.'
      : alSubmergenceStatus === 'moderate'
      ? 'Đạt yêu cầu vận hành (mức trung bình).'
      : 'Tỷ lệ ngập thấp! Bơm kém hiệu quả hoặc không lên nước. Cần hạ sâu điểm cấp khí hoặc giảm chiều cao nâng.';

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 text-balance">
            Cơ Điện (MEP) & Thủy Lực Đường Ống
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Tính chọn đường kính ống danh định (DN), gợi ý vật liệu theo nhiệt
            độ/hóa chất, kiểm tra ngược vận tốc (0,6–2,5 m/s), bơm công nghệ,
            phễu Inox 304, bộ trộn tĩnh, vòi khuấy Eductor và bơm Airlift.
          </p>
        </div>

        <div className="rounded-xl bg-slate-800 border border-slate-700/80 px-4 py-3 shrink-0 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900 print:break-inside-avoid">
          <div className="text-xs text-slate-400">
            Đồng bộ lưu lượng hệ thống (globalQ)
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
            {hydraulics.qHour.toFixed(1)} m³/h (Qmax ={' '}
            {hydraulics.qMaxHour.toFixed(1)} m³/h)
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {globalQ.toLocaleString('vi-VN')} m³/ngày
          </div>
        </div>
      </section>

      {/* 4 Tabs */}
      <div
        role="tablist"
        aria-label="Hạng mục cơ điện thủy lực"
        className="print:hidden flex items-center gap-2 overflow-x-auto pb-1"
      >
        {MEP_TABS.map((tab) => {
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

      {/* TAB 1: ỐNG THỦY LỰC */}
      {activeTab === 'pipe' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính Đường kính trong yêu cầu & Gợi ý vật liệu ống
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Q tính toán = {qPipeM3h.toFixed(2)} m³/h ({qPipeM3s.toFixed(4)}{' '}
                  m³/s)
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                D_trong_yêu_cầu = {dInReqMm.toFixed(1)} mm
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="pipe-q-src"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Nguồn lưu lượng thiết kế
                </label>
                <select
                  id="pipe-q-src"
                  value={pipe.flowSource}
                  onChange={(e) => {
                    setPipe((p) => ({ ...p, flowSource: e.target.value }));
                    setPipeOverride(null);
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="qMax">
                    Theo Qmax,h hệ thống ({hydraulics.qMaxHour.toFixed(1)} m³/h)
                  </option>
                  <option value="qAvg">
                    Theo Qtb,h hệ thống ({hydraulics.qHour.toFixed(1)} m³/h)
                  </option>
                  <option value="custom">Nhập lưu lượng nhánh riêng</option>
                </select>
              </div>

              {pipe.flowSource === 'custom' && (
                <NumberField
                  id="pipe-q-custom"
                  label="Lưu lượng nhánh (Q)"
                  unit="m³/h"
                  value={pipe.customFlowM3h}
                  min={0.5}
                  max={10000}
                  step={5}
                  onChange={(v) => {
                    setPipe((p) => ({ ...p, customFlowM3h: v }));
                    setPipeOverride(null);
                  }}
                />
              )}

              <NumberField
                id="pipe-v-target"
                label="Vận tốc mục tiêu thiết kế (V)"
                unit="m/s"
                value={pipe.targetVelMs}
                min={0.4}
                max={3.5}
                step={0.1}
                onChange={(v) => {
                  setPipe((p) => ({ ...p, targetVelMs: v }));
                  setPipeOverride(null);
                }}
                helperText="Gợi ý: Ống hút 0,6 – 1,2 m/s; Ống đẩy 1,5 – 2,5 m/s"
              />

              <div>
                <label
                  htmlFor="pipe-fluid"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Đặc tính lưu chất / Môi trường
                </label>
                <select
                  id="pipe-fluid"
                  value={pipe.fluidType}
                  onChange={(e) => {
                    setPipe((p) => ({ ...p, fluidType: e.target.value }));
                    setPipeOverride(null);
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="normal_water">
                    Nước sạch / Nước thải thường
                  </option>
                  <option value="hot_industrial">
                    Nước thải CN nhiệt cao / Dung môi
                  </option>
                  <option value="chemical">
                    Hóa chất ăn mòn (Clo / Axit / NaOH)
                  </option>
                  <option value="high_pressure_sludge">
                    Bùn ép / Đường ống chịu áp cao
                  </option>
                </select>
              </div>

              <NumberField
                id="pipe-temp"
                label="Nhiệt độ lưu chất"
                unit="°C"
                value={pipe.tempC}
                min={5}
                max={150}
                step={5}
                onChange={(v) => {
                  setPipe((p) => ({ ...p, tempC: v }));
                  setPipeOverride(null);
                }}
              />

              <NumberField
                id="pipe-press"
                label="Áp suất làm việc tối đa"
                unit="bar"
                value={pipe.pressureBar}
                min={0.5}
                max={25}
                step={0.5}
                onChange={(v) => {
                  setPipe((p) => ({ ...p, pressureBar: v }));
                  setPipeOverride(null);
                }}
              />
            </div>

            <div className="rounded-lg bg-slate-900/80 border border-slate-700/80 p-3.5 flex items-start gap-3">
              <Wrench className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-emerald-400">
                  Vật liệu gợi ý: {matSuggestion.material}
                </span>{' '}
                — {matSuggestion.reason}
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  2. Chọn ống DN thị trường & Kiểm tra ngược vận tốc thực (0,6 –
                  2,5 m/s)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Đề xuất gần nhất: DN {recommendedPipeRow.dn} ({activeMaterial}
                  , ID = {getPipeIdMm(recommendedPipeRow.dn, activeMaterial)} mm)
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPipeOverride({
                    material: matSuggestion.material,
                    dn: recommendedPipeRow.dn,
                  })
                }
                className="print:hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <RotateCcw className="h-3.5 w-3.5 text-emerald-500" />
                <span>Chọn DN tối ưu theo gợi ý</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pipe-ov-mat"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Vật liệu ống chọn thi công
                </label>
                <select
                  id="pipe-ov-mat"
                  value={activeMaterial}
                  onChange={(e) =>
                    setPipeOverride({
                      material: e.target.value,
                      dn: activeDn,
                    })
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="uPVC">Nhựa uPVC (PN10 / Class 3)</option>
                  <option value="Inox 304 SCH10S">
                    Thép không gỉ Inox 304 (SCH10S)
                  </option>
                  <option value="Inox 304 SCH40S">
                    Thép không gỉ Inox 304 (SCH40S - Áp cao)
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pipe-ov-dn"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Cỡ ống danh định thị trường (DN)
                </label>
                <select
                  id="pipe-ov-dn"
                  value={activeDn}
                  onChange={(e) =>
                    setPipeOverride({
                      material: activeMaterial,
                      dn: Number(e.target.value),
                    })
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {PIPE_CATALOG.map((row) => (
                    <option key={row.dn} value={row.dn}>
                      DN {row.dn} (ID thực ={' '}
                      {getPipeIdMm(row.dn, activeMaterial)} mm)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <StatusBanner
              ok={isPipeAllOk}
              titleOk={`ĐẠT CHUẨN ỐNG DN ${activeDn} (${activeMaterial})`}
              titleFail="CẢNH BÁO ĐỎ: VẬN TỐC HOẶC VẬT LIỆU ỐNG KHÔNG ĐẠT CHUẨN"
              message={
                isPipeAllOk
                  ? `Vận tốc thực trong ống DN ${activeDn} (ID = ${activeIdMm} mm) đạt ${pipeVelActual.toFixed(2)} m/s (nằm trong dải 0,60 – 2,50 m/s). Tổn thất áp lực = ${pipeHeadLossPer100m.toFixed(2)} m/100m.`
                  : `${!isPipeVelMinOk ? `Vận tốc thực (${pipeVelActual.toFixed(2)} m/s) < 0,60 m/s — Dễ lắng cặn tắc ống! ` : ''}${!isPipeVelMaxOk ? `Vận tốc thực (${pipeVelActual.toFixed(2)} m/s) > 2,50 m/s — Nguy cơ búa nước & mài mòn! ` : ''}${!isPipeTempMatOk ? `Nhiệt độ ${pipe.tempC}°C vượt giới hạn chịu nhiệt của uPVC — Cần chuyển sang Inox 304!` : ''}`
              }
              summaryRight={`v_thực = ${pipeVelActual.toFixed(2)} m/s`}
            />

            <CheckTable
              rows={[
                {
                  name: `Vận tốc thực trong ống DN ${activeDn} (ID = ${activeIdMm} mm)`,
                  standard: '0,60 – 2,50 m/s',
                  actual: `${pipeVelActual.toFixed(2)} m/s`,
                  ok: isPipeVelMinOk && isPipeVelMaxOk,
                  statusText: !isPipeVelMinOk
                    ? 'Quá chậm (< 0,6 m/s)'
                    : !isPipeVelMaxOk
                    ? 'Quá nhanh (> 2,5 m/s)'
                    : 'Đạt chuẩn',
                },
                {
                  name: 'Tương thích vật liệu theo nhiệt độ',
                  standard:
                    pipe.tempC >= 55 ? 'Inox 304 SCH10S/40S' : 'uPVC / Inox',
                  actual: `${activeMaterial} (${pipe.tempC}°C)`,
                  ok: isPipeTempMatOk,
                  statusText: isPipeTempMatOk
                    ? 'An toàn vật liệu'
                    : 'Biến dạng nhiệt',
                },
                {
                  name: 'Tổn thất ma sát dọc đường (Hazen-Williams)',
                  standard: '≤ 3,00 m/100m (khuyến nghị)',
                  actual: `${pipeHeadLossPer100m.toFixed(2)} m/100m`,
                  ok: pipeHeadLossPer100m <= 5.0,
                  statusText:
                    pipeHeadLossPer100m <= 5.0
                      ? 'Tổn thất hợp lý'
                      : 'Tổn thất cao',
                },
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 2: BƠM CÔNG NGHỆ */}
      {activeTab === 'pump' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính Cột áp (TDH) & Công suất Động cơ Bơm
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Q_bơm = {qPumpM3h.toFixed(1)} m³/h · Cột áp toàn phần TDH ={' '}
                  {totalDynamicHeadM.toFixed(2)} m
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                Motor chọn: {selectedMotorKw} kW (P_trục ={' '}
                {shaftPowerKw.toFixed(2)} kW)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="pump-q-src"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Lưu lượng bơm thiết kế
                </label>
                <select
                  id="pump-q-src"
                  value={pump.flowSource}
                  onChange={(e) =>
                    setPump((p) => ({ ...p, flowSource: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="qMax">
                    Theo Qmax,h ({hydraulics.qMaxHour.toFixed(1)} m³/h)
                  </option>
                  <option value="qAvg">
                    Theo Qtb,h ({hydraulics.qHour.toFixed(1)} m³/h)
                  </option>
                  <option value="custom">Nhập lưu lượng bơm riêng</option>
                </select>
              </div>

              {pump.flowSource === 'custom' && (
                <NumberField
                  id="pump-q-custom"
                  label="Lưu lượng 1 bơm (Q)"
                  unit="m³/h"
                  value={pump.customFlowM3h}
                  min={0.5}
                  max={5000}
                  step={5}
                  onChange={(v) =>
                    setPump((p) => ({ ...p, customFlowM3h: v }))
                  }
                />
              )}

              <NumberField
                id="pump-hstatic"
                label="Chiều cao bơm hình học (H_tĩnh)"
                unit="m"
                value={pump.staticHeadM}
                min={0}
                max={120}
                step={0.5}
                onChange={(v) => setPump((p) => ({ ...p, staticHeadM: v }))}
              />

              <NumberField
                id="pump-len"
                label="Tổng chiều dài tuyến ống đẩy"
                unit="m"
                value={pump.pipeLengthM}
                min={1}
                max={2000}
                step={5}
                onChange={(v) => setPump((p) => ({ ...p, pipeLengthM: v }))}
              />

              <div>
                <label
                  htmlFor="pump-suc-dn"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Cỡ ống hút (DN hút)
                </label>
                <select
                  id="pump-suc-dn"
                  value={pump.suctionDn}
                  onChange={(e) =>
                    setPump((p) => ({
                      ...p,
                      suctionDn: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {PIPE_CATALOG.map((r) => (
                    <option key={r.dn} value={r.dn}>
                      DN {r.dn} (ID {getPipeIdMm(r.dn, pump.pipeMaterial)} mm)
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-1 italic">
                  Gợi ý: V_hút = 0,6 – 1,2 m/s (chống xâm thực)
                </p>
              </div>

              <div>
                <label
                  htmlFor="pump-dis-dn"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Cỡ ống đẩy (DN đẩy)
                </label>
                <select
                  id="pump-dis-dn"
                  value={pump.dischargeDn}
                  onChange={(e) =>
                    setPump((p) => ({
                      ...p,
                      dischargeDn: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {PIPE_CATALOG.map((r) => (
                    <option key={r.dn} value={r.dn}>
                      DN {r.dn} (ID {getPipeIdMm(r.dn, pump.pipeMaterial)} mm)
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-1 italic">
                  Gợi ý: V_đẩy = 1,5 – 2,5 m/s
                </p>
              </div>

              <NumberField
                id="pump-eff"
                label="Hiệu suất thủy lực bơm (η_bơm)"
                unit="%"
                value={pump.pumpEffPct}
                min={30}
                max={90}
                step={2}
                onChange={(v) => setPump((p) => ({ ...p, pumpEffPct: v }))}
                helperText="Gợi ý: 60 – 80 %"
              />

              <NumberField
                id="pump-dens"
                label="Tỷ trọng lưu chất bơm"
                unit="kg/m³"
                value={pump.liquidDensity}
                min={950}
                max={1400}
                step={10}
                onChange={(v) => setPump((p) => ({ ...p, liquidDensity: v }))}
              />
            </div>

            <StatusBanner
              ok={isPumpAllOk}
              titleOk={`ĐẠT CHUẨN BƠM — CHỌN MOTOR ${selectedMotorKw} kW (TDH = ${totalDynamicHeadM.toFixed(1)} m)`}
              titleFail="CẢNH BÁO ĐỎ: VẬN TỐC ỐNG HÚT / ỐNG ĐẨY BƠM NGOÀI NGƯỠNG"
              message={
                isPumpAllOk
                  ? `Ống hút DN ${pump.suctionDn} (v = ${sucVelActual.toFixed(2)} m/s ≤ 1,5 m/s) và ống đẩy DN ${pump.dischargeDn} (v = ${disVelActual.toFixed(2)} m/s) đạt chuẩn. Công suất trục = ${shaftPowerKw.toFixed(2)} kW → Chọn động cơ ${selectedMotorKw} kW.`
                  : `${!isSucVelOk ? `Vận tốc ống hút (${sucVelActual.toFixed(2)} m/s) > 1,50 m/s — Nguy cơ xâm thực hỏng cánh bơm! ` : ''}${!isDisVelOk ? `Vận tốc ống đẩy (${disVelActual.toFixed(2)} m/s) ngoài dải 0,60 – 2,50 m/s.` : ''}`
              }
              summaryRight={`${selectedMotorKw} kW · H = ${totalDynamicHeadM.toFixed(1)} m`}
            />

            <CheckTable
              rows={[
                {
                  name: `Vận tốc ống hút DN ${pump.suctionDn} (Chống xâm thực)`,
                  standard: '≤ 1,50 m/s',
                  actual: `${sucVelActual.toFixed(2)} m/s`,
                  ok: isSucVelOk,
                  statusText: isSucVelOk
                    ? 'An toàn hút'
                    : 'Quá nhanh (Xâm thực)',
                },
                {
                  name: `Vận tốc ống đẩy DN ${pump.dischargeDn}`,
                  standard: '0,60 – 2,50 m/s',
                  actual: `${disVelActual.toFixed(2)} m/s`,
                  ok: isDisVelOk,
                  statusText: isDisVelOk ? 'Đạt chuẩn' : 'Ngoài ngưỡng',
                },
                {
                  name: 'Tổng cột áp toàn phần (TDH = H_tĩnh + Δh)',
                  standard: `H_tĩnh = ${pump.staticHeadM} m`,
                  actual: `${totalDynamicHeadM.toFixed(2)} m (Δh = ${(frictionLossTotalM + localLossM).toFixed(2)} m)`,
                  ok: true,
                  statusText: `P_trục = ${shaftPowerKw.toFixed(2)} kW`,
                },
                {
                  name: 'Công suất động cơ chọn (kèm dự phòng 15%)',
                  standard: `≥ ${requiredMotorKw.toFixed(2)} kW`,
                  actual: `${selectedMotorKw} kW`,
                  ok: true,
                  statusText: 'Cấu hình 1 chạy + 1 dự phòng',
                },
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 3: PHỄU THU BÙN INOX */}
      {activeTab === 'hopper' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Phễu Thu bùn Inox 304 (Bích {hopper.shape})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tính thể tích nón/chóp cụt, kiểm tra góc dốc tự trượt bùn (≥
                  55°) và bóc tách khối lượng tấm Inox 304.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                {hopper.shape === 'Tròn'
                  ? `Ø_lt = ${hopTopWTheo.toFixed(2)} m`
                  : hopper.shape === 'Vuông'
                  ? `Cạnh_lt = ${hopTopWTheo.toFixed(2)} m`
                  : `${hopTopLTheo.toFixed(2)} × ${hopTopWTheo.toFixed(2)} m`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="hop-shape"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Hình dạng bích miệng phễu Inox
                </label>
                <select
                  id="hop-shape"
                  value={hopper.shape}
                  onChange={(e) => {
                    setHopper((p) => ({ ...p, shape: e.target.value }));
                    setHopperOv(null);
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="Vuông">Vuông (Chóp cụt a × a)</option>
                  <option value="Chữ nhật">Chữ nhật (Chóp cụt L × W)</option>
                  <option value="Tròn">Tròn (Nón cụt Ø D)</option>
                </select>
              </div>

              <NumberField
                id="hop-vol"
                label="Thể tích chứa bùn yêu cầu (V_lt)"
                unit="m³"
                value={hopper.targetVolM3}
                min={0.1}
                max={50}
                step={0.1}
                onChange={(v) => {
                  setHopper((p) => ({ ...p, targetVolM3: v }));
                  setHopperOv(null);
                }}
              />

              <NumberField
                id="hop-h"
                label="Chiều cao phễu thiết kế (H)"
                unit="m"
                value={hopper.heightH}
                min={0.4}
                max={6.0}
                step={0.1}
                onChange={(v) => {
                  setHopper((p) => ({ ...p, heightH: v }));
                  setHopperOv(null);
                }}
              />

              <NumberField
                id="hop-out"
                label="Cửa xả bùn đáy phễu"
                unit="m"
                value={hopper.outletSizeM}
                min={0.08}
                max={0.8}
                step={0.05}
                onChange={(v) => {
                  setHopper((p) => ({ ...p, outletSizeM: v }));
                  setHopperOv(null);
                }}
              />

              <NumberField
                id="hop-thick"
                label="Độ dày tấm Inox 304 chế tạo"
                unit="mm"
                value={hopper.plateThicknessMm}
                min={1.5}
                max={10.0}
                step={0.5}
                onChange={(v) =>
                  setHopper((p) => ({ ...p, plateThicknessMm: v }))
                }
              />

              {hopper.shape === 'Chữ nhật' && (
                <NumberField
                  id="hop-ratio"
                  label="Tỷ lệ Dài / Rộng bích trên (L/W)"
                  unit="L/W"
                  value={hopper.ratioLW}
                  min={1.1}
                  max={3.5}
                  step={0.1}
                  onChange={(v) => {
                    setHopper((p) => ({ ...p, ratioLW: v }));
                    setHopperOv(null);
                  }}
                />
              )}
            </div>
          </section>

          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  2. Nhập đè kích thước phễu chế tạo & Tính thể tích nón/chóp
                  cụt
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kiểm tra ngược V_phễu thực tế và góc nghiêng tự chảy bùn (≥
                  55°).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setHopperOv({
                    d: roundUpToStep(hopTopWTheo, 0.1),
                    a: roundUpToStep(hopTopWTheo, 0.1),
                    l: roundUpToStep(hopTopLTheo, 0.1),
                    w: roundUpToStep(hopTopWTheo, 0.1),
                    out: hopper.outletSizeM,
                    h: hopper.heightH,
                  })
                }
                className="print:hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <RotateCcw className="h-3.5 w-3.5 text-emerald-500" />
                <span>Làm tròn theo lý thuyết</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {hopper.shape === 'Tròn' && (
                <NumberField
                  id="hop-ov-d"
                  label="Đường kính bích trên (D)"
                  unit="m"
                  value={activeHopD}
                  min={0.3}
                  max={8.0}
                  step={0.1}
                  onChange={(v) =>
                    setHopperOv({
                      d: v,
                      a: activeHopA,
                      l: activeHopL,
                      w: activeHopW,
                      out: activeHopOut,
                      h: activeHopH,
                    })
                  }
                />
              )}

              {hopper.shape === 'Vuông' && (
                <NumberField
                  id="hop-ov-a"
                  label="Cạnh bích vuông trên (a)"
                  unit="m"
                  value={activeHopA}
                  min={0.3}
                  max={8.0}
                  step={0.1}
                  onChange={(v) =>
                    setHopperOv({
                      d: activeHopD,
                      a: v,
                      l: activeHopL,
                      w: activeHopW,
                      out: activeHopOut,
                      h: activeHopH,
                    })
                  }
                />
              )}

              {hopper.shape === 'Chữ nhật' && (
                <>
                  <NumberField
                    id="hop-ov-l"
                    label="Chiều dài bích trên (L)"
                    unit="m"
                    value={activeHopL}
                    min={0.3}
                    max={10.0}
                    step={0.1}
                    onChange={(v) =>
                      setHopperOv({
                        d: activeHopD,
                        a: activeHopA,
                        l: v,
                        w: activeHopW,
                        out: activeHopOut,
                        h: activeHopH,
                      })
                    }
                  />
                  <NumberField
                    id="hop-ov-w"
                    label="Chiều rộng bích trên (W)"
                    unit="m"
                    value={activeHopW}
                    min={0.3}
                    max={8.0}
                    step={0.1}
                    onChange={(v) =>
                      setHopperOv({
                        d: activeHopD,
                        a: activeHopA,
                        l: activeHopL,
                        w: v,
                        out: activeHopOut,
                        h: activeHopH,
                      })
                    }
                  />
                </>
              )}

              <NumberField
                id="hop-ov-out"
                label="Kích thước cửa xả đáy"
                unit="m"
                value={activeHopOut}
                min={0.05}
                max={1.0}
                step={0.05}
                onChange={(v) =>
                  setHopperOv({
                    d: activeHopD,
                    a: activeHopA,
                    l: activeHopL,
                    w: activeHopW,
                    out: v,
                    h: activeHopH,
                  })
                }
              />

              <NumberField
                id="hop-ov-h"
                label="Chiều cao phễu thực tế (H)"
                unit="m"
                value={activeHopH}
                min={0.3}
                max={6.0}
                step={0.1}
                onChange={(v) =>
                  setHopperOv({
                    d: activeHopD,
                    a: activeHopA,
                    l: activeHopL,
                    w: activeHopW,
                    out: activeHopOut,
                    h: v,
                  })
                }
              />
            </div>

            <StatusBanner
              ok={isHopAllOk}
              titleOk="ĐẠT CHUẨN PHỄU THU BÙN INOX 304"
              titleFail="CẢNH BÁO ĐỎ: THIẾU THỂ TÍCH HOẶC GÓC DỐC TỰ CHẢY QUÁ THOẢI"
              message={
                isHopAllOk
                  ? `Thể tích nón/chóp cụt = ${hopVolActual.toFixed(2)} m³ (≥ ${hopper.targetVolM3} m³), góc thành phễu = ${hopSlopeDeg.toFixed(1)}° (≥ 55°). Khối lượng Inox 304 dày ${hopper.plateThicknessMm} mm ≈ ${hopInoxMassKg.toFixed(1)} kg.`
                  : `${!isHopVolOk ? `Thể tích thực (${hopVolActual.toFixed(2)} m³) < yêu cầu (${hopper.targetVolM3} m³). ` : ''}${!isHopSlopeOk ? `Góc nghiêng thành phễu (${hopSlopeDeg.toFixed(1)}°) < 55° — Bùn dễ bám thành không tự tụt xuống đáy!` : ''}`
              }
              summaryRight={`V = ${hopVolActual.toFixed(2)} m³ · ${hopSlopeDeg.toFixed(1)}°`}
            />

            <CheckTable
              rows={[
                {
                  name: `Thể tích nón / chóp cụt thực tế (Bích ${hopper.shape})`,
                  standard: `≥ ${hopper.targetVolM3.toFixed(2)} m³`,
                  actual: `${hopVolActual.toFixed(2)} m³`,
                  ok: isHopVolOk,
                  statusText: isHopVolOk ? 'Đủ thể tích' : 'Thiếu thể tích',
                },
                {
                  name: 'Góc nghiêng nhỏ nhất thành phễu (tự trượt bùn)',
                  standard: '≥ 55,0°',
                  actual: `${hopSlopeDeg.toFixed(1)}°`,
                  ok: isHopSlopeOk,
                  statusText: isHopSlopeOk
                    ? 'Tự trượt tốt'
                    : 'Đọng bùn (< 55°)',
                },
                {
                  name: `Diện tích & Khối lượng Inox 304 (tấm ${hopper.plateThicknessMm} mm)`,
                  standard: 'Đã gồm +8% bích & gân',
                  actual: `${hopSurfaceM2.toFixed(2)} m² · ${hopInoxMassKg.toFixed(1)} kg`,
                  ok: true,
                  statusText: 'Dự toán chế tạo',
                },
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 4: BỘ TRỘN TĨNH (STATIC MIXER) */}
      {activeTab === 'static_mixer' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Bộ Trộn Tĩnh Trong Ống (Static Mixer)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kiểm tra vận tốc dòng chảy trong ống, Gradient trộn tức thời G
                  (s⁻¹), chiều dài lắp đặt và tổn thất áp lực qua các cánh xoắn
                  trộn hóa chất.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                G_trộn = {mixGSec.toFixed(0)} s⁻¹ · ΔP = {mixDeltaPM.toFixed(2)}{' '}
                m
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <NumberField
                id="mix-q"
                label="Lưu lượng qua bộ trộn tĩnh"
                unit="m³/h"
                value={eductor.mixerFlowM3h}
                min={1}
                max={5000}
                step={5}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, mixerFlowM3h: v }))
                }
              />

              <div>
                <label
                  htmlFor="mix-dn"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Cỡ ống bộ trộn tĩnh (DN)
                </label>
                <select
                  id="mix-dn"
                  value={eductor.mixerDn}
                  onChange={(e) =>
                    setEductor((p) => ({
                      ...p,
                      mixerDn: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {PIPE_CATALOG.map((r) => (
                    <option key={r.dn} value={r.dn}>
                      DN {r.dn} (ID {getPipeIdMm(r.dn, eductor.mixerMaterial)} mm)
                    </option>
                  ))}
                </select>
              </div>

              <NumberField
                id="mix-elem"
                label="Số phần tử cánh xoắn"
                unit="cánh"
                value={eductor.mixerElements}
                min={2}
                max={12}
                step={1}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, mixerElements: v }))
                }
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Vận tốc qua ống (DN {eductor.mixerDn})
                </div>
                <div
                  className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                    isMixVelOk ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {mixVelMs.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-slate-400">m/s</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Chuẩn: 0,60 – 2,50 m/s
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">Cường độ trộn G</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                    isMixGOk ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {mixGSec.toFixed(0)}{' '}
                  <span className="text-xs font-normal text-slate-400">s⁻¹</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Chuẩn: ≥ 500 s⁻¹
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">Tổn thất áp lực ΔP</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                  {mixDeltaPM.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-slate-400">m</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  ≈ {(mixDeltaPPa / 1000).toFixed(2)} kPa
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Chiều dài đoạn trộn (L)
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-sky-300 tabular-nums">
                  {mixLengthM.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-slate-400">m</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  τ ≈ {mixTimeSec.toFixed(2)} giây · ID {mixIdMm} mm
                </div>
              </div>
            </div>

            <StatusBanner
              ok={isStaticMixerAllOk}
              titleOk="ĐẠT CHUẨN BỘ TRỘN TĨNH (STATIC MIXER)"
              titleFail="CẢNH BÁO ĐỎ: THÔNG SỐ BỘ TRỘN TĨNH CHƯA ĐẠT"
              message={
                isStaticMixerAllOk
                  ? `Static Mixer DN ${eductor.mixerDn} (${mixElementsCount} cánh xoắn, dài ${mixLengthM.toFixed(2)} m) đạt v = ${mixVelMs.toFixed(2)} m/s, cường độ trộn G = ${mixGSec.toFixed(0)} s⁻¹ với tổn thất áp ΔP = ${mixDeltaPM.toFixed(2)} m.`
                  : `${!isMixVelOk ? `Vận tốc qua bộ trộn tĩnh (${mixVelMs.toFixed(2)} m/s) ngoài dải 0,60–2,50 m/s — nên điều chỉnh cỡ ống DN. ` : ''}${!isMixGOk ? `Gradient trộn G (${mixGSec.toFixed(0)} s⁻¹) < 500 s⁻¹ — chưa đủ lực trộn hóa chất, hãy giảm nhẹ DN ống hoặc tăng số cánh xoắn.` : ''}`
              }
              summaryRight={`v = ${mixVelMs.toFixed(2)} m/s · G = ${mixGSec.toFixed(0)} s⁻¹`}
            />

            <CheckTable
              rows={[
                {
                  name: `Vận tốc dòng chảy qua Bộ trộn tĩnh DN ${eductor.mixerDn} (ID ${mixIdMm} mm)`,
                  standard: '0,60 – 2,50 m/s',
                  actual: `${mixVelMs.toFixed(2)} m/s`,
                  ok: isMixVelOk,
                  statusText: isMixVelOk
                    ? 'Đạt chuẩn'
                    : mixVelMs < 0.6
                    ? 'Vận tốc quá thấp'
                    : 'Vận tốc quá cao',
                },
                {
                  name: `Cường độ trộn tức thời G (${mixElementsCount} cánh xoắn, L = ${mixLengthM.toFixed(2)} m)`,
                  standard: '≥ 500 s⁻¹',
                  actual: `${mixGSec.toFixed(0)} s⁻¹`,
                  ok: isMixGOk,
                  statusText: isMixGOk ? 'Trộn tức thời tốt' : 'Trộn yếu',
                },
                {
                  name: 'Tổn thất cột áp qua cụm cánh xoắn (ΔP)',
                  standard: '≤ 3,00 m cột nước',
                  actual: `${mixDeltaPM.toFixed(2)} m (${(mixDeltaPPa / 1000).toFixed(2)} kPa)`,
                  ok: mixDeltaPM <= 3.0,
                  statusText:
                    mixDeltaPM <= 3.0
                      ? 'Tổn thất hợp lý'
                      : 'Tổn thất cao — lưu ý cột áp bơm',
                },
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 5: VÒI KHUẤY EDUCTOR */}
      {activeTab === 'eductor' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Vòi Khuấy Trộn Eductor Trong Bể (Mixing Eductor)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tính lưu lượng tuần hoàn hiệu dụng qua cơ chế hút cuốn dòng
                  thứ cấp, tần suất đảo trộn bể (lần/h) và vận tốc tia tại họng
                  phun Nozzle.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                Đảo bể = {tankTurnoverPerHour.toFixed(2)} lần/h · v_tia ={' '}
                {nozzleVelMs.toFixed(1)} m/s
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <NumberField
                id="ed-tank"
                label="Thể tích bể đặt đầu phun Eductor"
                unit="m³"
                value={eductor.tankVolM3}
                min={5}
                max={2000}
                step={5}
                onChange={(v) => setEductor((p) => ({ ...p, tankVolM3: v }))}
              />

              <NumberField
                id="ed-q"
                label="Lưu lượng bơm động lực Eductor"
                unit="m³/h"
                value={eductor.recircFlowM3h}
                min={1}
                max={1000}
                step={5}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, recircFlowM3h: v }))
                }
              />

              <NumberField
                id="ed-ratio"
                label="Tỷ số hút cuốn dòng thứ cấp"
                unit="lần"
                value={eductor.entrainmentRatio}
                min={2}
                max={5}
                step={0.5}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, entrainmentRatio: v }))
                }
              />

              <NumberField
                id="ed-num"
                label="Số đầu phun Eductor lắp trong bể"
                unit="đầu"
                value={eductor.numEductors}
                min={1}
                max={24}
                step={1}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, numEductors: v }))
                }
              />

              <NumberField
                id="ed-noz"
                label="Đường kính họng phun (Nozzle)"
                unit="mm"
                value={eductor.nozzleDiaMm}
                min={10}
                max={60}
                step={2}
                onChange={(v) =>
                  setEductor((p) => ({ ...p, nozzleDiaMm: v }))
                }
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Lưu lượng tuần hoàn hiệu dụng
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-sky-300 tabular-nums">
                  {qEductorEffectiveM3h.toFixed(0)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    m³/h
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  Gấp {(1 + eductorEntrainment).toFixed(1)}× bơm động lực
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Tần suất đảo trộn bể
                </div>
                <div
                  className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                    isEductorTurnoverOk ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {tankTurnoverPerHour.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    lần/h
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Chuẩn: ≥ 1,50 lần/giờ
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Vận tốc tia họng phun
                </div>
                <div
                  className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                    isNozzleVelOk ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {nozzleVelMs.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">m/s</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Chuẩn: 6,0 – 18,0 m/s
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 p-3.5 print:bg-transparent print:border-gray-300 print:break-inside-avoid">
                <div className="text-xs text-slate-400">
                  Lưu lượng động lực / đầu phun
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                  {qOneNozzleM3h.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    m³/h
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  {eductorCount} đầu · Nozzle Ø{eductorNozzleDiaMm} mm
                </div>
              </div>
            </div>

            <StatusBanner
              ok={isEductorOnlyAllOk}
              titleOk="ĐẠT CHUẨN KHUẤY TRỘN VÒI EDUCTOR"
              titleFail="CẢNH BÁO ĐỎ: THÔNG SỐ VÒI KHUẤY EDUCTOR CHƯA ĐẠT"
              message={
                isEductorOnlyAllOk
                  ? `Cụm ${eductorCount} đầu phun Eductor (Nozzle Ø${eductorNozzleDiaMm} mm) tạo tổng lưu lượng tuần hoàn hiệu dụng ${qEductorEffectiveM3h.toFixed(0)} m³/h, đạt ${tankTurnoverPerHour.toFixed(2)} lần đảo bể/giờ và vận tốc tia ${nozzleVelMs.toFixed(1)} m/s.`
                  : `${!isEductorTurnoverOk ? `Tần suất đảo trộn bể (${tankTurnoverPerHour.toFixed(2)} lần/h) < 1,50 lần/h — dễ lắng cặn góc chết, cần tăng lưu lượng bơm động lực. ` : ''}${!isNozzleVelOk ? `Vận tốc tia họng phun (${nozzleVelMs.toFixed(1)} m/s) ngoài dải 6,0–18,0 m/s — cần chỉnh đường kính Nozzle hoặc số đầu phun.` : ''}`
              }
              summaryRight={`Đảo bể = ${tankTurnoverPerHour.toFixed(2)} lần/h · v_tia = ${nozzleVelMs.toFixed(1)} m/s`}
            />

            <CheckTable
              rows={[
                {
                  name: 'Lưu lượng khuấy hiệu dụng & Tần suất đảo bể Eductor',
                  standard: '≥ 1,50 lần/giờ',
                  actual: `${qEductorEffectiveM3h.toFixed(0)} m³/h (${tankTurnoverPerHour.toFixed(2)} lần/h)`,
                  ok: isEductorTurnoverOk,
                  statusText: isEductorTurnoverOk
                    ? 'Đủ khuấy đảo'
                    : 'Lắng cặn góc bể',
                },
                {
                  name: `Vận tốc tia họng phun Ø${eductorNozzleDiaMm} mm (${eductorCount} đầu)`,
                  standard: '6,0 – 18,0 m/s',
                  actual: `${nozzleVelMs.toFixed(1)} m/s`,
                  ok: isNozzleVelOk,
                  statusText: isNozzleVelOk
                    ? 'Tạo hút cuốn tốt'
                    : nozzleVelMs < 6
                    ? 'Tia phun yếu'
                    : 'Áp lực tia quá cao',
                },
                {
                  name: `Phân bổ lưu lượng động lực (${eductorCount} đầu, tỷ số hút cuốn 1:${eductorEntrainment.toFixed(1)})`,
                  standard: 'Cấp đồng đều theo nhánh ống góp',
                  actual: `${qOneNozzleM3h.toFixed(1)} m³/h/đầu`,
                  ok: qOneNozzleM3h > 0,
                  statusText: qOneNozzleM3h > 0 ? 'Ổn định' : 'Kiểm tra Q bơm',
                },
              ]}
            />
          </section>
        </div>
      )}

      {/* TAB 5: TÍNH TOÁN BƠM AIRLIFT */}
      {activeTab === 'airlift' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-5 sm:p-6 space-y-5 print:bg-transparent print:border print:border-gray-300 print:shadow-none print:text-gray-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-700/70">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  1. Tính toán Bơm Airlift (Ingersoll-Rand hệ mét)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kiểm tra tỷ lệ ngập S, tính lưu lượng khí nén cần cấp, áp suất
                  tối thiểu tại điểm thổi khí và đề xuất cỡ ống nâng / ống khí.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                L_ống = {Number(alTotalHeightM || 0).toFixed(2)} m · Hệ số C ={' '}
                {Number(alCoeffC || 0).toFixed(1)}
              </span>
            </div>

            {/* Thông số đầu vào */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <NumberField
                id="al-q-liquid"
                label="Lưu lượng nước/bùn cần bơm (Q_lỏng)"
                unit="m³/h"
                value={airlift.qLiquidM3h}
                min={0.1}
                max={500}
                step={0.5}
                onChange={(v) =>
                  setAirlift((p) => ({ ...p, qLiquidM3h: v }))
                }
                helperText="Lưu lượng tuần hoàn nội bộ, bơm bùn RAS hoặc xả bùn WAS"
              />

              <NumberField
                id="al-submergence"
                label="Chiều cao ngập ống (H_s)"
                unit="m"
                value={airlift.submergenceM}
                min={0.1}
                max={20}
                step={0.1}
                onChange={(v) =>
                  setAirlift((p) => ({ ...p, submergenceM: v }))
                }
                helperText="Từ điểm cấp khí nén đến mực nước hoạt động trong bể"
              />

              <NumberField
                id="al-lift"
                label="Chiều cao nâng (H_l)"
                unit="m"
                value={airlift.liftM}
                min={0.1}
                max={10}
                step={0.1}
                onChange={(v) => setAirlift((p) => ({ ...p, liftM: v }))}
                helperText="Từ mực nước bể lên đến tâm ống xả phía trên"
              />

              <div>
                <label
                  htmlFor="al-fluid-type"
                  className="block text-sm font-medium text-slate-200 mb-2"
                >
                  Loại chất lỏng bơm
                </label>
                <select
                  id="al-fluid-type"
                  value={alFluid.id}
                  onChange={(e) =>
                    setAirlift((p) => ({ ...p, fluidType: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {AIRLIFT_FLUID_LIST.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-400">
                  Hệ số hiệu chỉnh độ nhớt / nồng độ bùn: K ={' '}
                  {Number(alFluid.kFactor || 1).toFixed(2).replace('.', ',')}
                </p>
              </div>

              <NumberField
                id="al-headloss"
                label="Tổn thất áp suất ống khí & van (Δh_khí)"
                unit="mH₂O"
                value={airlift.headLossM}
                min={0}
                max={5}
                step={0.1}
                onChange={(v) => setAirlift((p) => ({ ...p, headLossM: v }))}
                helperText="Gợi ý: 0,3 – 0,8 mH₂O cho van điều tiết, co cút & đường ống"
              />
            </div>

            {/* 4 Thẻ Kết quả Chính nổi bật */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Thẻ 1: Tỷ lệ ngập S */}
              <div
                className={`rounded-xl border p-4 sm:p-5 space-y-2.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid ${
                  alSubmergenceStatus === 'optimal'
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : alSubmergenceStatus === 'moderate'
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-red-500/15 border-red-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${
                      alSubmergenceStatus === 'optimal'
                        ? 'text-emerald-400'
                        : alSubmergenceStatus === 'moderate'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }`}
                  >
                    1. Tỷ lệ ngập ống (S)
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      alSubmergenceStatus === 'optimal'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : alSubmergenceStatus === 'moderate'
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-red-500/15 border-red-500/40 text-red-300'
                    }`}
                  >
                    {alSubmergenceStatus === 'optimal'
                      ? 'Tối ưu (≥ 65%)'
                      : alSubmergenceStatus === 'moderate'
                      ? 'Trung bình (55–65%)'
                      : 'Thấp (< 55%)'}
                  </span>
                </div>

                <div
                  className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
                    alSubmergenceStatus === 'optimal'
                      ? 'text-emerald-400'
                      : alSubmergenceStatus === 'moderate'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }`}
                >
                  {Number(alSubmergenceRatioPct || 0).toFixed(1)}%
                </div>

                <div className="h-2 w-full rounded-full bg-slate-900/80 border border-slate-700/70 overflow-hidden print:hidden">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, Number(alSubmergenceRatioPct || 0))
                      )}%`,
                    }}
                    className={`h-full transition-all duration-200 ${
                      alSubmergenceStatus === 'optimal'
                        ? 'bg-emerald-500'
                        : alSubmergenceStatus === 'moderate'
                        ? 'bg-amber-500'
                        : 'bg-red-600'
                    }`}
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {alSubmergenceMessage}
                </p>
              </div>

              {/* Thẻ 2: Lưu lượng khí nén cần cấp */}
              <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-4 sm:p-5 space-y-2 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                    2. Lưu lượng khí nén cần cấp
                  </span>
                  <Wind className="h-4 w-4 text-sky-400 shrink-0" />
                </div>

                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <div className="font-mono text-2xl sm:text-3xl font-extrabold text-sky-300 tabular-nums">
                    {Number(alQAirM3h || 0).toFixed(2)}{' '}
                    <span className="text-base sm:text-lg font-semibold">
                      m³/h
                    </span>
                  </div>
                  <div className="font-mono text-sm sm:text-base font-bold text-slate-200 tabular-nums">
                    ({Number(alQAirLmin || 0).toFixed(1)} L/phút)
                  </div>
                </div>

                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Tỷ số khí/nước V_a = {Number(alAirWaterRatio || 0).toFixed(2)}{' '}
                  m³ khí/m³ lỏng · C = {Number(alCoeffC || 0).toFixed(1)} · K ={' '}
                  {Number(alFluid.kFactor || 1).toFixed(2)}
                </p>
              </div>

              {/* Thẻ 3: Áp suất khí tối thiểu */}
              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 sm:p-5 space-y-2 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    3. Áp suất khí tối thiểu tại điểm cấp
                  </span>
                  <Gauge className="h-4 w-4 text-emerald-400 shrink-0" />
                </div>

                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-slate-100 tabular-nums">
                  {Number(alPMinM || 0).toFixed(2)}{' '}
                  <span className="text-base sm:text-lg font-semibold text-slate-300">
                    mH₂O
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-emerald-400 tabular-nums">
                  <span>{Number(alPMinKpa || 0).toFixed(1)} kPa</span>
                  <span className="text-slate-500">·</span>
                  <span>{Number(alPMinBar || 0).toFixed(3)} bar</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">
                    (H_s {Number(alSubmergenceM || 0).toFixed(1)} + Δh{' '}
                    {Number(alHeadLossM || 0).toFixed(1)} m)
                  </span>
                </div>
              </div>

              {/* Thẻ 4: Đề xuất Đường kính ống */}
              <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-4 sm:p-5 space-y-2.5 print:bg-transparent print:border-gray-400 print:break-inside-avoid">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    4. Đề xuất Đường kính ống (uPVC / Inox)
                  </span>
                  <GitCommitHorizontal className="h-4 w-4 text-emerald-400 shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 px-3 py-2 print:bg-transparent print:border-gray-300">
                    <div className="text-[11px] text-slate-400">
                      Ống nâng nước/bùn (v ≤ 1,2 m/s)
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                      Ø{alRiserPipe.odMm} mm
                    </div>
                    <div
                      className={`font-mono text-[11px] tabular-nums ${
                        alRiserPipe.ok ? 'text-slate-300' : 'text-red-400'
                      }`}
                    >
                      v_w = {Number(alRiserPipe.velMs || 0).toFixed(2)} m/s (ID
                      ≈ {Number(alRiserPipe.idMm || 0).toFixed(1)} mm)
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 px-3 py-2 print:bg-transparent print:border-gray-300">
                    <div className="text-[11px] text-slate-400">
                      Ống cấp khí nén (v ≤ 15 m/s)
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-sky-400 tabular-nums">
                      Ø{alAirPipe.odMm} mm
                    </div>
                    <div
                      className={`font-mono text-[11px] tabular-nums ${
                        alAirPipe.ok ? 'text-slate-300' : 'text-red-400'
                      }`}
                    >
                      v_khí = {Number(alAirPipe.velMs || 0).toFixed(2)} m/s (ID
                      ≈ {Number(alAirPipe.idMm || 0).toFixed(1)} mm)
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Banner đánh giá thiết kế thực chiến */}
            {alSubmergenceStatus === 'low' ? (
              <div
                role="status"
                className="rounded-xl border border-red-500/40 bg-red-500/15 p-4 flex items-start gap-3 text-red-200 print:break-inside-avoid"
              >
                <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    CẢNH BÁO TỶ LỆ NGẬP THẤP (S ={' '}
                    {Number(alSubmergenceRatioPct || 0).toFixed(1)}% &lt; 55%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    {alSubmergenceMessage}
                  </p>
                </div>
              </div>
            ) : alSubmergenceStatus === 'moderate' ? (
              <div
                role="status"
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-4 flex items-start gap-3 text-amber-200 print:break-inside-avoid"
              >
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    TỶ LỆ NGẬP TRUNG BÌNH (S ={' '}
                    {Number(alSubmergenceRatioPct || 0).toFixed(1)}%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    {alSubmergenceMessage} Nếu có thể, tăng H_s hoặc giảm H_l để
                    S ≥ 65% giúp tiết kiệm lưu lượng khí máy thổi khí.
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 flex items-start gap-3 text-emerald-200 print:break-inside-avoid"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-bold tracking-tight">
                    ĐẠT CHUẨN THIẾT KẾ BƠM AIRLIFT (S ={' '}
                    {Number(alSubmergenceRatioPct || 0).toFixed(1)}%)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    {alSubmergenceMessage} Chọn ống nâng Ø{alRiserPipe.odMm} mm
                    (v = {Number(alRiserPipe.velMs || 0).toFixed(2)} m/s), ống
                    cấp khí Ø{alAirPipe.odMm} mm và nguồn khí ≥{' '}
                    {Number(alQAirM3h || 0).toFixed(2)} m³/h tại áp suất tối
                    thiểu {Number(alPMinKpa || 0).toFixed(1)} kPa.
                  </p>
                </div>
              </div>
            )}

            {/* Bảng kiểm tra thông số Airlift */}
            <CheckTable
              rows={[
                {
                  name: `Tỷ lệ ngập ống S = H_s / (H_s + H_l) (${Number(alSubmergenceM || 0).toFixed(2)} / ${Number(alTotalHeightM || 0).toFixed(2)} m)`,
                  standard: '≥ 65% (tối ưu) · ≥ 55% (đạt)',
                  actual: `${Number(alSubmergenceRatioPct || 0).toFixed(1)}% (C = ${Number(alCoeffC || 0).toFixed(1)})`,
                  ok: alSubmergenceStatus !== 'low',
                  statusText:
                    alSubmergenceStatus === 'optimal'
                      ? 'Tối ưu'
                      : alSubmergenceStatus === 'moderate'
                      ? 'Đạt (Trung bình)'
                      : 'Ngập thấp (< 55%)',
                },
                {
                  name: `Lưu lượng khí nén cấp (${alFluid.shortLabel}, K = ${Number(alFluid.kFactor || 1).toFixed(2)})`,
                  standard: `V_a = ${Number(alAirWaterRatio || 0).toFixed(2)} m³ khí/m³ lỏng`,
                  actual: `${Number(alQAirM3h || 0).toFixed(2)} m³/h (${Number(alQAirLmin || 0).toFixed(1)} L/phút)`,
                  ok: alQAirM3h > 0 && alSubmergenceStatus !== 'low',
                  statusText:
                    alQAirM3h > 0 ? 'Định mức khí nén' : 'Chưa đủ thông số',
                },
                {
                  name: 'Áp suất khí nén tối thiểu tại đầu thổi',
                  standard: 'P_máy thổi ≥ H_s + Δh_khí',
                  actual: `${Number(alPMinM || 0).toFixed(2)} mH₂O (${Number(alPMinKpa || 0).toFixed(1)} kPa · ${Number(alPMinBar || 0).toFixed(3)} bar)`,
                  ok: true,
                  statusText: 'Kiểm tra cột áp blower',
                },
                {
                  name: `Ống nâng đề xuất Ø${alRiserPipe.odMm} mm (ID ≈ ${Number(alRiserPipe.idMm || 0).toFixed(1)} mm)`,
                  standard: 'v_nước ≤ 1,20 m/s',
                  actual: `${Number(alRiserPipe.velMs || 0).toFixed(2)} m/s`,
                  ok: alRiserPipe.ok,
                  statusText: alRiserPipe.ok
                    ? 'Đạt vận tốc nâng'
                    : 'Cần tăng cỡ ống > Ø168',
                },
                {
                  name: `Ống cấp khí đề xuất Ø${alAirPipe.odMm} mm (ID ≈ ${Number(alAirPipe.idMm || 0).toFixed(1)} mm)`,
                  standard: 'v_khí ≤ 15,0 m/s',
                  actual: `${Number(alAirPipe.velMs || 0).toFixed(2)} m/s`,
                  ok: alAirPipe.ok,
                  statusText: alAirPipe.ok
                    ? 'Đạt vận tốc khí'
                    : 'Cần tăng cỡ ống > Ø60',
                },
              ]}
            />

            {/* Lưu ý thi công Airlift */}
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-sky-200 leading-relaxed print:bg-transparent print:border-gray-400 print:text-gray-900 print:break-inside-avoid">
              <Info className="h-4 w-4 sm:h-5 sm:w-5 text-sky-400 shrink-0 mt-0.5 print:text-gray-900" />
              <div className="min-w-0 flex-1">
                <span className="font-semibold">Lưu ý thi công Airlift: </span>
                <span>
                  Nên đặt đầu cấp khí cao hơn đáy bể 15–20 cm để tránh hút cặn
                  rác lớn; lắp van bi/van kim chỉnh khí trên nhánh cấp khí để
                  điều tiết lưu lượng thực tế.
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      <EquipmentSelector
        key={`omnieco_equipments_mephydraulics_${activeTab}`}
        moduleLabel={MEP_EQUIPMENT_LABELS[activeTab] || 'Hạng mục MEP & Ống'}
        storageKey={`omnieco_equipments_mephydraulics_${activeTab}`}
      />
    </div>
  );
}
