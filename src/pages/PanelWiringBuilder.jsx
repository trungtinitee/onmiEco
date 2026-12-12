import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Cable,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Edit3,
  FileSpreadsheet,
  Filter,
  Layers,
  LayoutGrid,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
  Square,
  Table,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_PROJECT_ID, useAppContext } from '../context/AppContext';
import { useProjectState } from '../hooks/useProjectState';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getProcurementStorageKey } from '../components/ProcurementList';
import { safeSetItem } from '../utils/storage';

// ============================================================================
// 1. THƯ VIỆN LINH KIỆN CHUẨN & QUY CÁCH DÂY ĐIỆN
// ============================================================================

const COMPONENT_LIBRARY = [
  {
    type: 'mcb',
    label: 'MCB Điều khiển',
    prefix: 'CB',
    defaultModel: 'LS BKN 2P 6A',
    unit: 'Cái',
    category: 'Thiết bị đóng cắt',
    pinNote: 'Cấp nguồn điều khiển L/N bảo vệ ngắn mạch cho mạch nhị thứ.',
    pins: ['L_in', 'L_out', 'N_in', 'N_out'],
  },
  {
    type: 'bvp',
    label: 'Bảo vệ pha BVP',
    prefix: 'BVP',
    defaultModel: 'Mikro MX200A / Selec 600VPR',
    unit: 'Cái',
    category: 'Thiết bị bảo vệ',
    pinNote: 'L1-L2-L3 đo 3 pha; 15 là chân chung (COM), 18 đóng (NO) khi pha chuẩn.',
    pins: ['L1', 'L2', 'L3', '15 (COM)', '16 (NC)', '18 (NO)'],
  },
  {
    type: 'estop',
    label: 'Nút Dừng khẩn E-Stop',
    prefix: 'ES',
    defaultModel: 'Schneider XB2-BS542',
    unit: 'Cái',
    category: 'Nút nhấn & Công tắc',
    pinNote: 'Tiếp điểm thường đóng (NC) mắc nối tiếp đầu nguồn điều khiển.',
    pins: ['1 (NC)', '2 (NC)'],
  },
  {
    type: 'contactor',
    label: 'Khởi động từ Contactor',
    prefix: 'K',
    defaultModel: 'LS MC-18b 220VAC',
    unit: 'Cái',
    category: 'Thiết bị đóng cắt',
    pinNote: 'A1-A2 là cuộn hút; 13-14 là tiếp điểm phụ NO; 21-22 là tiếp điểm phụ NC.',
    pins: ['A1', 'A2', '13 (NO)', '14 (NO)', '21 (NC)', '22 (NC)'],
  },
  {
    type: 'overload',
    label: 'Rơ le nhiệt OL',
    prefix: 'OL',
    defaultModel: 'LS MT-32',
    unit: 'Cái',
    category: 'Thiết bị bảo vệ',
    pinNote: '95-96 (NC) ngắt cuộn hút khi quá tải; 97-98 (NO) đóng đèn/còi báo lỗi.',
    pins: ['95 (NC)', '96 (NC)', '97 (NO)', '98 (NO)'],
  },
  {
    type: 'relay14',
    label: 'Rơ le trung gian 14 chân MY4N',
    prefix: 'R',
    defaultModel: 'Omron MY4N-J 220VAC + Đế PYF14A',
    unit: 'Bộ',
    category: 'Rơ le & Timer',
    pinNote: '13-14 là cuộn hút; 4 cặp tiếp điểm độc lập (9,10,11,12 là COM; 1-4 NC; 5-8 NO).',
    pins: [
      '13',
      '14 (Coil)',
      '9-1 (NC)',
      '9-5 (NO)',
      '10-2 (NC)',
      '10-6 (NO)',
      '11-3 (NC)',
      '11-7 (NO)',
      '12-4 (NC)',
      '12-8 (NO)',
    ],
  },
  {
    type: 'relay8',
    label: 'Rơ le trung gian 8 chân MK2P',
    prefix: 'R',
    defaultModel: 'Omron MK2P-I 220VAC + Đế PF083A',
    unit: 'Bộ',
    category: 'Rơ le & Timer',
    pinNote: '2-7 là cuộn hút; 1 là COM cặp 1 (4 NC, 3 NO); 8 là COM cặp 2 (5 NC, 6 NO).',
    pins: ['2', '7 (Coil)', '1-4 (NC)', '1-3 (NO)', '8-5 (NC)', '8-6 (NO)'],
  },
  {
    type: 'timer',
    label: 'Timer tuần hoàn / Timer trễ',
    prefix: 'T',
    defaultModel: 'Omron H3CR-A8 / DH48S-S 220VAC',
    unit: 'Bộ',
    category: 'Rơ le & Timer',
    pinNote: '2-7 là nguồn nuôi cuộn; 8-5 (NC) & 8-6 (NO) cặp thời gian chính; 1-4 & 1-3 cặp 2.',
    pins: ['2', '7 (Coil)', '8-5 (NC)', '8-6 (NO)', '1-4 (NC)', '1-3 (NO)'],
  },
  {
    type: 'moa',
    label: 'Công tắc 3 vị trí M-O-A',
    prefix: 'SW',
    defaultModel: 'Hanyoung / Schneider 3 vị trí M-O-A',
    unit: 'Cái',
    category: 'Nút nhấn & Công tắc',
    pinNote: 'COM nhận nguồn điều khiển; xoay trái MAN (tay), giữa OFF, xoay phải AUTO.',
    pins: ['COM', 'MAN', 'AUTO'],
  },
  {
    type: 'pushbutton',
    label: 'Nút nhấn ON/OFF',
    prefix: 'PB',
    defaultModel: 'IDEC / Hanyoung Ø22',
    unit: 'Cái',
    category: 'Nút nhấn & Công tắc',
    pinNote: '1-2 tiếp điểm thường đóng (OFF); 3-4 tiếp điểm thường mở (ON).',
    pins: ['1-2 (NC)', '3-4 (NO)'],
  },
  {
    type: 'lamp',
    label: 'Đèn báo',
    prefix: 'HL',
    defaultModel: 'Đèn báo LED Ø22 220VAC',
    unit: 'Cái',
    category: 'Đèn báo & Tín hiệu',
    pinNote: 'X1 nhận tín hiệu pha L; X2 nối dây trung tính N.',
    pins: ['X1', 'X2'],
  },
  {
    type: 'float',
    label: 'Phao mức nước',
    prefix: 'FS',
    defaultModel: 'Phao điện Mac3 / Techno 5m',
    unit: 'Bộ',
    category: 'Cảm biến & Phao mức',
    pinNote: 'COM dây chung (thường màu Đen); NO (Nâu) đóng khi phao nổi; NC (Xanh) đóng khi phao chìm.',
    pins: ['COM', 'NO', 'NC'],
  },
  {
    type: 'vfd',
    label: 'Biến tần VFD',
    prefix: 'VFD',
    defaultModel: 'LS iG5A / Delta MS300',
    unit: 'Cái',
    category: 'Biến tần & Điều khiển',
    pinNote: 'COM-DI1/DI2 lệnh chạy dừng; RA-RB-RC rơ le báo lỗi tích hợp trong biến tần.',
    pins: ['COM', 'DI1', 'DI2', 'RA', 'RB', 'RC'],
  },
  {
    type: 'domino',
    label: 'Cầu đấu Domino',
    prefix: 'TB',
    defaultModel: 'Cầu đấu Domino Hanyoung 15A',
    unit: 'Thanh',
    category: 'Phụ kiện tủ điện',
    pinNote: 'Dùng chia dây chung L/N, nối tín hiệu ra phao/bơm ngoài hiện trường, tránh kẹp ≥3 dây vào 1 chân.',
    pins: ['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X8', 'X9', 'X10'],
  },
  {
    type: 'custom',
    label: 'Thiết bị tùy chỉnh',
    prefix: 'DEV',
    defaultModel: '',
    unit: 'Cái',
    category: 'Thiết bị tủ điện',
    pinNote: 'Tự đặt tên riêng, nhóm thiết bị và danh sách chân kết nối cách nhau bằng dấu phẩy.',
    pins: ['1', '2', '3', '4'],
  },
];

const COMPONENT_MAP = Object.fromEntries(
  COMPONENT_LIBRARY.map((item) => [item.type, item])
);

const WIRE_OPTIONS = [
  {
    id: 'red_1.5',
    label: 'Đỏ · 1.5 mm²',
    color: 'Đỏ',
    section: '1.5 mm²',
    swatch: '#ef4444',
  },
  {
    id: 'yellow_1.0',
    label: 'Vàng · 1.0 mm²',
    color: 'Vàng',
    section: '1.0 mm²',
    swatch: '#eab308',
  },
  {
    id: 'blue_1.5',
    label: 'Xanh dương · 1.5 mm²',
    color: 'Xanh dương',
    section: '1.5 mm²',
    swatch: '#3b82f6',
  },
  {
    id: 'black_1.5',
    label: 'Đen · 1.5 mm²',
    color: 'Đen',
    section: '1.5 mm²',
    swatch: '#334155',
  },
  {
    id: 'black_2.5',
    label: 'Đen · 2.5 mm²',
    color: 'Đen',
    section: '2.5 mm²',
    swatch: '#0f172a',
  },
  {
    id: 'orange_1.0',
    label: 'Cam · 1.0 mm²',
    color: 'Cam',
    section: '1.0 mm²',
    swatch: '#f97316',
  },
  {
    id: 'pe_1.5',
    label: 'Xanh lá/Vàng (PE) · 1.5 mm²',
    color: 'Xanh lá/Vàng (PE)',
    section: '1.5 mm²',
    swatch: '#22c55e',
    isPE: true,
  },
];

const WIRE_OPTION_MAP = Object.fromEntries(
  WIRE_OPTIONS.map((w) => [w.id, w])
);

const DEFAULT_COLD_TEST_CHECKLIST = [
  {
    id: 'chk_short',
    label: 'Đo thông mạch & cách điện nguồn điều khiển L – N (đảm bảo không chập/ngắn mạch).',
    checked: false,
  },
  {
    id: 'chk_torque',
    label: 'Kiểm tra siết lực toàn bộ ốc vít đầu cos trên thiết bị, Contactor và cầu đấu Domino.',
    checked: false,
  },
  {
    id: 'chk_pe',
    label: 'Kiểm tra nối đất tiếp địa (PE) cho vỏ tủ, cánh cửa tủ và thanh tiếp địa chung.',
    checked: false,
  },
  {
    id: 'chk_safety',
    label: 'Thử tác động nút Dừng khẩn (E-Stop), Bảo vệ pha (BVP) và nút Test trên Rơ le nhiệt (OL).',
    checked: false,
  },
  {
    id: 'chk_logic',
    label: 'Đóng riêng MCB điều khiển (ngắt động lực) — kiểm tra logic chạy tay MAN & tự động AUTO/Phao.',
    checked: false,
  },
  {
    id: 'chk_ol_amp',
    label: 'Chỉnh dòng tác động Rơ le nhiệt (OL) khớp dòng định mức động cơ trước khi đóng điện động lực.',
    checked: false,
  },
];

const INITIAL_WIRING_STATE = {
  panelName: 'Tủ điện Điều khiển Trạm XLNT',
  devices: [],
  wires: [],
  checklist: DEFAULT_COLD_TEST_CHECKLIST,
};

// ============================================================================
// 2. HÀM TIỆN ÍCH & MẠCH MẪU CHUẨN CÔNG NGHIỆP
// ============================================================================

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function parsePinsString(raw) {
  return Array.from(
    new Set(
      String(raw || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
    )
  );
}

function getNextSymbol(baseSymbol, existingDevices) {
  const existingSet = new Set(
    existingDevices.map((d) => String(d.symbol || '').trim().toUpperCase())
  );
  const clean = String(baseSymbol || 'DEV').trim().toUpperCase();
  const match = clean.match(/^([A-Z_-]+?)(\d+)$/);

  let prefix = clean;
  let num = 1;
  if (match) {
    prefix = match[1];
    num = parseInt(match[2], 10) + 1;
  } else {
    num = 2;
  }

  let candidate = `${prefix}${num}`;
  while (existingSet.has(candidate)) {
    num += 1;
    candidate = `${prefix}${num}`;
  }
  return candidate;
}

function suggestInitialSymbolForType(type, existingDevices) {
  const lib = COMPONENT_MAP[type] || COMPONENT_MAP.custom;
  const existingSet = new Set(
    existingDevices.map((d) => String(d.symbol || '').trim().toUpperCase())
  );
  if (type === 'bvp' && !existingSet.has('BVP')) return 'BVP';
  let idx = 1;
  while (existingSet.has(`${lib.prefix}${idx}`)) {
    idx += 1;
  }
  return `${lib.prefix}${idx}`;
}

function suggestNextFerrule(wires) {
  let maxNum = 0;
  (wires || []).forEach((w) => {
    const m = String(w.ferrule || '')
      .trim()
      .match(/^#?(\d+)$/);
    if (m) {
      const val = parseInt(m[1], 10);
      if (Number.isFinite(val) && val > maxNum) maxNum = val;
    }
  });
  const next = maxNum + 1;
  return `#${String(next).padStart(2, '0')}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getDeviceDisplayName(dev) {
  const lib = COMPONENT_MAP[dev?.type] || COMPONENT_MAP.custom;
  const trimmedName = String(dev?.name || '').trim();
  if (trimmedName) return trimmedName;
  const trimmedCustomType = String(dev?.customTypeLabel || '').trim();
  if (dev?.type === 'custom' && trimmedCustomType) return trimmedCustomType;
  return lib.label;
}

function getDeviceSubtitleInfo(dev) {
  const lib = COMPONENT_MAP[dev?.type] || COMPONENT_MAP.custom;
  const displayName = getDeviceDisplayName(dev);
  const model = String(dev?.model || '').trim();
  const customType = String(dev?.customTypeLabel || '').trim();
  const normalizedName = displayName.toLowerCase();

  if (dev?.type === 'custom') {
    const hasDistinctCustomType =
      Boolean(customType) && customType.toLowerCase() !== normalizedName;
    const hasDistinctModel =
      Boolean(model) && model.toLowerCase() !== normalizedName;
    const cardParts = [];
    if (hasDistinctCustomType) cardParts.push(customType);
    if (hasDistinctModel) cardParts.push(model);

    return {
      displayName,
      tableSubLabel: hasDistinctCustomType ? customType : '',
      cardSubLabel: cardParts.join(' · '),
    };
  }

  const showLibLabel = lib.label.toLowerCase() !== normalizedName;
  const cardParts = [];
  if (showLibLabel) cardParts.push(lib.label);
  cardParts.push(model || 'Chưa rõ model');

  return {
    displayName,
    tableSubLabel: showLibLabel ? lib.label : '',
    cardSubLabel: cardParts.join(' · '),
  };
}

function buildPresetSinglePump() {
  const defs = [
    { key: 'CB1', type: 'mcb', symbol: 'CB1', name: 'MCB Điều khiển 2P 6A', model: 'LS BKN 2P 6A' },
    { key: 'BVP', type: 'bvp', symbol: 'BVP', name: 'Bảo vệ mất pha / ngược pha', model: 'Mikro MX200A' },
    { key: 'ES1', type: 'estop', symbol: 'ES1', name: 'Nút dừng khẩn cấp mặt tủ', model: 'Schneider XB2-BS542' },
    { key: 'SW1', type: 'moa', symbol: 'SW1', name: 'Công tắc M-O-A Bơm 1', model: 'Hanyoung CR-253 (3 vị trí)' },
    { key: 'FS1', type: 'float', symbol: 'FS1', name: 'Phao mức nước bể thu gom', model: 'Phao Mac3 5m' },
    { key: 'K1', type: 'contactor', symbol: 'K1', name: 'Khởi động từ Bơm nước thải 1', model: 'LS MC-18b 220VAC' },
    { key: 'OL1', type: 'overload', symbol: 'OL1', name: 'Rơ le nhiệt bảo vệ Bơm 1', model: 'LS MT-32' },
    { key: 'HL1', type: 'lamp', symbol: 'HL1', name: 'Đèn báo Chạy Bơm 1 (Xanh)', model: 'Đèn LED Ø22 220VAC Xanh' },
    { key: 'HL2', type: 'lamp', symbol: 'HL2', name: 'Đèn báo Sự cố Bơm 1 (Đỏ)', model: 'Đèn LED Ø22 220VAC Đỏ' },
    { key: 'TB1', type: 'domino', symbol: 'TB1', name: 'Cầu đấu Domino chia dây & ra Phao', model: 'Domino Hanyoung 15A (10P)' },
  ];

  const idMap = {};
  const devices = defs.map((d) => {
    const id = uid('dev');
    idMap[d.key] = id;
    const lib = COMPONENT_MAP[d.type];
    return {
      id,
      type: d.type,
      symbol: d.symbol,
      name: d.name,
      model: d.model,
      unit: lib.unit,
      pins: [...lib.pins],
    };
  });

  const wireDefs = [
    ['#01', 'red_1.5', 'CB1', 'L_out', 'BVP', '15 (COM)', 0.6, 'Cấp nguồn pha L vào chân chung bảo vệ pha'],
    ['#02', 'red_1.5', 'BVP', '18 (NO)', 'ES1', '1 (NC)', 0.8, 'Đủ pha BVP đóng tiếp điểm 18 cấp nút dừng khẩn'],
    ['#03', 'red_1.5', 'ES1', '2 (NC)', 'TB1', 'X1', 0.9, 'Sau E-Stop đưa về cầu đấu X1 chia nhánh điều khiển & báo lỗi'],
    ['#04', 'red_1.5', 'TB1', 'X1', 'OL1', '95 (NC)', 0.7, 'Từ cầu đấu X1 cấp qua tiếp điểm thường đóng OL1'],
    ['#05', 'red_1.5', 'OL1', '96 (NC)', 'TB1', 'X2', 0.7, 'Sau bảo vệ quá tải OL1 về X2 chia sang công tắc & đèn chạy'],
    ['#06', 'red_1.5', 'TB1', 'X2', 'SW1', 'COM', 0.8, 'Nguồn bảo vệ quá tải cấp chân chung công tắc M-O-A'],
    ['#07', 'yellow_1.0', 'SW1', 'MAN', 'K1', 'A1', 0.9, 'Chế độ chạy tay (MAN) cấp trực tiếp cuộn hút K1'],
    ['#08', 'yellow_1.0', 'SW1', 'AUTO', 'TB1', 'X3', 0.8, 'Chế độ tự động (AUTO) ra cầu đấu X3 cấp phao mức'],
    ['#09', 'yellow_1.0', 'TB1', 'X3', 'FS1', 'COM', 1.2, 'Đầu dây phao mức nước nối từ cầu đấu X3'],
    ['#10', 'yellow_1.0', 'FS1', 'NO', 'TB1', 'X4', 1.2, 'Tín hiệu phao đóng khi đầy nước hồi về cầu đấu X4'],
    ['#11', 'yellow_1.0', 'TB1', 'X4', 'K1', 'A1', 0.8, 'Tín hiệu AUTO từ phao đóng cuộn hút Contactor K1'],
    ['#12', 'red_1.5', 'TB1', 'X2', 'K1', '13 (NO)', 0.6, 'Nguồn cấp tiếp điểm phụ NO của K1 cho đèn báo chạy'],
    ['#13', 'yellow_1.0', 'K1', '14 (NO)', 'HL1', 'X1', 0.9, 'Khi K1 hút bật đèn xanh báo Bơm 1 đang chạy'],
    ['#14', 'orange_1.0', 'TB1', 'X1', 'OL1', '97 (NO)', 0.7, 'Nguồn sau E-Stop cấp tiếp điểm NO báo quá tải OL1'],
    ['#15', 'orange_1.0', 'OL1', '98 (NO)', 'HL2', 'X1', 0.9, 'Quá tải Bơm 1 đóng tiếp điểm 98 bật đèn đỏ sự cố'],
    ['N', 'blue_1.5', 'CB1', 'N_out', 'TB1', 'X5', 0.7, 'Dây trung tính N từ MCB về thanh Domino X5'],
    ['N', 'blue_1.5', 'TB1', 'X5', 'TB1', 'X6', 0.2, 'Cầu nối trung tính X5–X6 tránh kẹp quá 2 dây/chân'],
    ['N', 'blue_1.5', 'TB1', 'X5', 'K1', 'A2', 0.8, 'Trung tính N cấp cuộn hút K1'],
    ['N', 'blue_1.5', 'TB1', 'X6', 'HL1', 'X2', 0.9, 'Trung tính N cấp đèn báo chạy HL1'],
    ['N', 'blue_1.5', 'TB1', 'X6', 'HL2', 'X2', 0.9, 'Trung tính N cấp đèn báo sự cố HL2'],
  ];

  const wires = wireDefs.map(
    ([ferrule, wireTypeId, fromKey, fromPin, toKey, toPin, lengthM, note]) => ({
      id: uid('wire'),
      ferrule,
      wireTypeId,
      fromDeviceId: idMap[fromKey],
      fromPin,
      toDeviceId: idMap[toKey],
      toPin,
      lengthM,
      note,
      done: false,
    })
  );

  return {
    panelName: 'Tủ điện Bơm đơn M-O-A + BVP + E-Stop + Phao',
    devices,
    wires,
  };
}

function buildPresetDualAlternatingPumps() {
  const defs = [
    { key: 'CB1', type: 'mcb', symbol: 'CB1', name: 'MCB Điều khiển 2P 6A', model: 'LS BKN 2P 6A' },
    { key: 'BVP', type: 'bvp', symbol: 'BVP', name: 'Bảo vệ pha nguồn 3P', model: 'Mikro MX200A' },
    { key: 'ES1', type: 'estop', symbol: 'ES1', name: 'Nút dừng khẩn E-Stop', model: 'Schneider XB2-BS542' },
    { key: 'SW1', type: 'moa', symbol: 'SW1', name: 'Công tắc chọn chế độ M-O-A hệ bơm', model: 'Hanyoung CR-253' },
    { key: 'FS1', type: 'float', symbol: 'FS1', name: 'Phao mức nước chạy bơm tự động', model: 'Phao Mac3 5m' },
    { key: 'T1', type: 'timer', symbol: 'T1', name: 'Timer luân phiên thời gian 2 bơm', model: 'Omron H3CR-A8 220VAC' },
    { key: 'R1', type: 'relay14', symbol: 'R1', name: 'Rơ le trung gian chọn bơm & gọi dự phòng', model: 'Omron MY4N-J 220VAC + Đế PYF14A' },
    { key: 'K1', type: 'contactor', symbol: 'K1', name: 'Khởi động từ Bơm 1', model: 'LS MC-18b 220VAC' },
    { key: 'OL1', type: 'overload', symbol: 'OL1', name: 'Rơ le nhiệt Bơm 1', model: 'LS MT-32' },
    { key: 'K2', type: 'contactor', symbol: 'K2', name: 'Khởi động từ Bơm 2', model: 'LS MC-18b 220VAC' },
    { key: 'OL2', type: 'overload', symbol: 'OL2', name: 'Rơ le nhiệt Bơm 2', model: 'LS MT-32' },
    { key: 'HL1', type: 'lamp', symbol: 'HL1', name: 'Đèn báo Chạy Bơm 1 (Xanh)', model: 'Đèn LED Ø22 220VAC Xanh' },
    { key: 'HL2', type: 'lamp', symbol: 'HL2', name: 'Đèn báo Chạy Bơm 2 (Xanh)', model: 'Đèn LED Ø22 220VAC Xanh' },
    { key: 'HL3', type: 'lamp', symbol: 'HL3', name: 'Đèn báo Sự cố Quá tải (Đỏ)', model: 'Đèn LED Ø22 220VAC Đỏ' },
    { key: 'TB1', type: 'domino', symbol: 'TB1', name: 'Cầu đấu Domino chia dây L/N & Phao', model: 'Domino Hanyoung 15A (10P)' },
  ];

  const idMap = {};
  const devices = defs.map((d) => {
    const id = uid('dev');
    idMap[d.key] = id;
    const lib = COMPONENT_MAP[d.type];
    return {
      id,
      type: d.type,
      symbol: d.symbol,
      name: d.name,
      model: d.model,
      unit: lib.unit,
      pins: [...lib.pins],
    };
  });

  const wireDefs = [
    ['#01', 'red_1.5', 'CB1', 'L_out', 'BVP', '15 (COM)', 0.6, 'Nguồn pha L vào chân chung bảo vệ pha'],
    ['#02', 'red_1.5', 'BVP', '18 (NO)', 'ES1', '1 (NC)', 0.8, 'Đủ pha BVP → nút dừng khẩn E-Stop'],
    ['#03', 'red_1.5', 'ES1', '2 (NC)', 'TB1', 'X1', 0.8, 'Nguồn sau E-Stop đưa về thanh Domino X1'],
    ['#04', 'red_1.5', 'TB1', 'X1', 'SW1', 'COM', 0.8, 'Nguồn điều khiển cấp chân chung công tắc M-O-A'],
    ['#05', 'yellow_1.0', 'SW1', 'AUTO', 'TB1', 'X2', 0.7, 'Nhánh AUTO ra cầu đấu X2 cấp phao mức'],
    ['#06', 'yellow_1.0', 'TB1', 'X2', 'FS1', 'COM', 1.2, 'Cấp nguồn phao mức nước bể thu'],
    ['#07', 'yellow_1.0', 'FS1', 'NO', 'TB1', 'X3', 1.2, 'Tín hiệu phao đầy nước hồi về cầu đấu X3'],
    ['#08', 'yellow_1.0', 'TB1', 'X3', 'T1', '2', 0.7, 'Tín hiệu AUTO cấp nguồn nuôi Timer luân phiên T1'],
    ['#09', 'yellow_1.0', 'SW1', 'MAN', 'TB1', 'X3', 0.8, 'Chế độ MAN chạy cưỡng bức nối vào thanh lệnh X3'],
    ['#10', 'yellow_1.0', 'T1', '8-6 (NO)', 'R1', '13', 0.6, 'Hết thời gian định kỳ Timer T1 hút R1 đảo sang Bơm 2'],
    ['#11', 'red_1.5', 'TB1', 'X3', 'R1', '9-1 (NC)', 0.7, 'Nhánh mặc định Bơm 1 qua tiếp điểm NC của R1'],
    ['#12', 'yellow_1.0', 'R1', '9-1 (NC)', 'OL1', '95 (NC)', 0.7, 'Lệnh chạy Bơm 1 đi qua bảo vệ quá tải OL1'],
    ['#13', 'yellow_1.0', 'OL1', '96 (NC)', 'K1', 'A1', 0.6, 'Cấp cuộn hút Contactor K1 chạy Bơm 1'],
    ['#14', 'red_1.5', 'TB1', 'X3', 'R1', '9-5 (NO)', 0.7, 'Nhánh luân phiên Bơm 2 qua tiếp điểm NO của R1'],
    ['#15', 'yellow_1.0', 'R1', '9-5 (NO)', 'OL2', '95 (NC)', 0.7, 'Lệnh chạy Bơm 2 đi qua bảo vệ quá tải OL2'],
    ['#16', 'yellow_1.0', 'OL2', '96 (NC)', 'K2', 'A1', 0.6, 'Cấp cuộn hút Contactor K2 chạy Bơm 2'],
    ['#17', 'orange_1.0', 'OL1', '97 (NO)', 'TB1', 'X1', 0.7, 'Nguồn báo lỗi & gọi bơm dự phòng khi OL1 tác động'],
    ['#18', 'orange_1.0', 'OL1', '98 (NO)', 'OL2', '95 (NC)', 0.8, 'Dự phòng lỗi: Bơm 1 quá tải tự động gọi chạy Bơm 2'],
    ['#19', 'orange_1.0', 'OL2', '98 (NO)', 'OL1', '95 (NC)', 0.8, 'Dự phòng lỗi: Bơm 2 quá tải tự động gọi chạy Bơm 1'],
    ['#20', 'orange_1.0', 'OL1', '98 (NO)', 'HL3', 'X1', 0.9, 'Bật đèn đỏ báo sự cố quá tải bơm'],
    ['#21', 'yellow_1.0', 'K1', '14 (NO)', 'HL1', 'X1', 0.9, 'Tiếp điểm phụ K1 bật đèn xanh báo Bơm 1 chạy'],
    ['#22', 'yellow_1.0', 'K2', '14 (NO)', 'HL2', 'X1', 0.9, 'Tiếp điểm phụ K2 bật đèn xanh báo Bơm 2 chạy'],
    ['N', 'blue_1.5', 'CB1', 'N_out', 'TB1', 'X7', 0.7, 'Trung tính N từ MCB về nhóm thanh Domino X7–X10'],
    ['N', 'blue_1.5', 'TB1', 'X7', 'TB1', 'X8', 0.2, 'Cầu nối trung tính X7–X8'],
    ['N', 'blue_1.5', 'TB1', 'X8', 'TB1', 'X9', 0.2, 'Cầu nối trung tính X8–X9'],
    ['N', 'blue_1.5', 'TB1', 'X9', 'TB1', 'X10', 0.2, 'Cầu nối trung tính X9–X10'],
    ['N', 'blue_1.5', 'TB1', 'X7', 'T1', '7 (Coil)', 0.7, 'Trung tính N cấp cuộn Timer T1'],
    ['N', 'blue_1.5', 'TB1', 'X7', 'R1', '14 (Coil)', 0.7, 'Trung tính N cấp cuộn Rơ le R1'],
    ['N', 'blue_1.5', 'TB1', 'X8', 'K1', 'A2', 0.8, 'Trung tính N cấp cuộn hút K1'],
    ['N', 'blue_1.5', 'TB1', 'X8', 'K2', 'A2', 0.8, 'Trung tính N cấp cuộn hút K2'],
    ['N', 'blue_1.5', 'TB1', 'X9', 'HL1', 'X2', 0.9, 'Trung tính N cấp đèn báo HL1'],
    ['N', 'blue_1.5', 'TB1', 'X9', 'HL2', 'X2', 0.9, 'Trung tính N cấp đèn báo HL2'],
    ['N', 'blue_1.5', 'TB1', 'X10', 'HL3', 'X2', 0.9, 'Trung tính N cấp đèn báo sự cố HL3'],
  ];

  const wires = wireDefs.map(
    ([ferrule, wireTypeId, fromKey, fromPin, toKey, toPin, lengthM, note]) => ({
      id: uid('wire'),
      ferrule,
      wireTypeId,
      fromDeviceId: idMap[fromKey],
      fromPin,
      toDeviceId: idMap[toKey],
      toPin,
      lengthM,
      note,
      done: false,
    })
  );

  return {
    panelName: 'Tủ điện Cặp bơm Luân phiên + Dự phòng lỗi',
    devices,
    wires,
  };
}

function createBomId() {
  return `BOM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================================
// 3. COMPONENT CHÍNH: TRỢ LÝ ĐẤU NỐI TỦ ĐIỆN ĐIỀU KHIỂN
// ============================================================================

export default function PanelWiringBuilder() {
  const { currentProjectId, currentProject, openPrintModal } = useAppContext();
  const activeProjectId =
    currentProjectId || currentProject?.id || DEFAULT_PROJECT_ID;

  const [state, setState] = useProjectState(
    'mep_panel_wiring',
    INITIAL_WIRING_STATE
  );

  const devices = useMemo(
    () => (Array.isArray(state?.devices) ? state.devices : []),
    [state?.devices]
  );
  const wires = useMemo(
    () => (Array.isArray(state?.wires) ? state.wires : []),
    [state?.wires]
  );
  const checklist = useMemo(
    () =>
      Array.isArray(state?.checklist) && state.checklist.length > 0
        ? state.checklist
        : DEFAULT_COLD_TEST_CHECKLIST,
    [state?.checklist]
  );
  const panelName = state?.panelName || INITIAL_WIRING_STATE.panelName;

  const [activeTab, setActiveTab] = useState('design'); // 'design' | 'field' | 'materials'
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'grid' : 'table'
  );
  const [notice, setNotice] = useState(null); // { ok, message, linkTo? }

  const isMobileRef = useRef(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  // Tự động chuyển sang chế độ Thẻ (Card Grid) khi thu nhỏ xuống màn hình Mobile (< 768px)
  useEffect(() => {
    const handleResize = () => {
      const isMobile = window.innerWidth < 768;
      if (isMobile && !isMobileRef.current) {
        setViewMode('grid');
      }
      isMobileRef.current = isMobile;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Device Modal state
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDeviceId, setEditingDeviceId] = useState(null);
  const [deviceForm, setDeviceForm] = useState({
    type: 'contactor',
    symbol: '',
    name: '',
    customTypeLabel: '',
    model: '',
    unit: 'Cái',
    pinsText: '',
  });
  const [deviceFormError, setDeviceFormError] = useState('');

  // Wire Builder state (khởi tạo đồng bộ sẵn từ devices/wires hiện có)
  const [editingWireId, setEditingWireId] = useState(null);
  const [wireForm, setWireForm] = useState(() => {
    const initialDevices = Array.isArray(state?.devices) ? state.devices : [];
    const initialWires = Array.isArray(state?.wires) ? state.wires : [];
    const d0 = initialDevices[0] || null;
    const d1 = initialDevices[1] || d0;
    const fromPin = d0?.pins?.[0] || '';
    const toPin =
      d1 && d0 && d1.id === d0.id
        ? d1.pins?.[1] || d1.pins?.[0] || ''
        : d1?.pins?.[0] || '';
    return {
      ferrule: suggestNextFerrule(initialWires),
      wireTypeId: 'red_1.5',
      fromDeviceId: d0?.id || '',
      fromPin,
      toDeviceId: d1?.id || '',
      toPin,
      lengthM: '0.8',
      note: '',
    };
  });
  const [wireFormError, setWireFormError] = useState('');
  const [wireFormSuccess, setWireFormSuccess] = useState('');
  const wireSuccessTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (wireSuccessTimerRef.current) {
        window.clearTimeout(wireSuccessTimerRef.current);
      }
    };
  }, []);

  // Field execution filter state
  const [fieldDeviceFilter, setFieldDeviceFilter] = useState('all');
  const [fieldStatusFilter, setFieldStatusFilter] = useState('all'); // 'all' | 'pending' | 'done'
  const [fieldSearch, setFieldSearch] = useState('');

  // Modals: Pinout Reference, Preset Choice, Delete Confirm, Push BOM Confirm
  const [pinoutModalOpen, setPinoutModalOpen] = useState(false);
  const [presetPrompt, setPresetPrompt] = useState(null); // { key: 'single' | 'dual', title }
  const [deleteDeviceConfirm, setDeleteDeviceConfirm] = useState(null); // { device, wireCount }
  const [pushBomModalOpen, setPushBomModalOpen] = useState(false);

  const anyModalOpen = Boolean(
    deviceModalOpen ||
      pinoutModalOpen ||
      presetPrompt ||
      deleteDeviceConfirm ||
      pushBomModalOpen
  );
  useBodyScrollLock(anyModalOpen);

  useEffect(() => {
    if (!anyModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDeviceModalOpen(false);
        setPinoutModalOpen(false);
        setPresetPrompt(null);
        setDeleteDeviceConfirm(null);
        setPushBomModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen]);

  const showToast = useCallback((ok, message, linkTo = null) => {
    setNotice({ ok, message, linkTo });
  }, []);

  // Maps & Terminal wire occupancy counts
  const deviceMap = useMemo(() => {
    const map = new Map();
    devices.forEach((d) => map.set(d.id, d));
    return map;
  }, [devices]);

  // Map key: `${deviceId}::${pin}` -> count of wires attached
  const pinWireCountMap = useMemo(() => {
    const counts = new Map();
    wires.forEach((w) => {
      if (w.fromDeviceId && w.fromPin) {
        const k1 = `${w.fromDeviceId}::${w.fromPin}`;
        counts.set(k1, (counts.get(k1) || 0) + 1);
      }
      if (w.toDeviceId && w.toPin) {
        const k2 = `${w.toDeviceId}::${w.toPin}`;
        counts.set(k2, (counts.get(k2) || 0) + 1);
      }
    });
    return counts;
  }, [wires]);

  // All terminals with >= 3 wires (for smart warning)
  const overloadedTerminals = useMemo(() => {
    const list = [];
    pinWireCountMap.forEach((count, key) => {
      if (count >= 3) {
        const [devId, pin] = key.split('::');
        const dev = deviceMap.get(devId);
        if (dev) {
          list.push({
            key,
            deviceId: devId,
            symbol: dev.symbol,
            deviceName: dev.name,
            pin,
            count,
          });
        }
      }
    });
    return list;
  }, [pinWireCountMap, deviceMap]);

  // Đồng bộ chặt chẽ 4 dropdown (fromDeviceId, fromPin, toDeviceId, toPin) mỗi khi danh sách thiết bị thay đổi
  useEffect(() => {
    if (editingWireId) return;
    setWireForm((prev) => {
      if (devices.length === 0) {
        if (
          !prev.fromDeviceId &&
          !prev.fromPin &&
          !prev.toDeviceId &&
          !prev.toPin
        ) {
          return prev;
        }
        return {
          ...prev,
          fromDeviceId: '',
          fromPin: '',
          toDeviceId: '',
          toPin: '',
        };
      }

      const d0 = devices[0];
      const d1 = devices[1] || d0;

      const matchedFromDev =
        devices.find((d) => d.id === prev.fromDeviceId) || d0;
      const fromPins = Array.isArray(matchedFromDev?.pins)
        ? matchedFromDev.pins
        : [];
      const nextFromDeviceId = matchedFromDev?.id || '';
      const nextFromPin = fromPins.includes(prev.fromPin)
        ? prev.fromPin
        : fromPins[0] || '';

      let matchedToDev = devices.find((d) => d.id === prev.toDeviceId) || d1;
      // Nếu vừa thêm thiết bị thứ 2 mà nguồn & đích đang dính chung vào thiết bị 1, tự tách đích sang thiết bị 2
      if (
        devices.length >= 2 &&
        matchedToDev?.id === matchedFromDev?.id &&
        prev.fromPin === prev.toPin
      ) {
        matchedToDev =
          devices.find((d) => d.id !== matchedFromDev?.id) || matchedToDev;
      }
      const toPins = Array.isArray(matchedToDev?.pins) ? matchedToDev.pins : [];
      const nextToDeviceId = matchedToDev?.id || '';
      let nextToPin = toPins.includes(prev.toPin)
        ? prev.toPin
        : toPins[0] || '';

      // Nếu chỉ có 1 thiết bị nhiều chân và chân nguồn đang trùng chân đích mặc định, tự đẩy chân đích sang chân thứ 2
      if (
        nextFromDeviceId === nextToDeviceId &&
        nextFromPin === nextToPin &&
        toPins.length > 1 &&
        !toPins.includes(prev.toPin)
      ) {
        nextToPin = toPins.find((p) => p !== nextFromPin) || nextToPin;
      }

      if (
        prev.fromDeviceId === nextFromDeviceId &&
        prev.fromPin === nextFromPin &&
        prev.toDeviceId === nextToDeviceId &&
        prev.toPin === nextToPin
      ) {
        return prev;
      }

      return {
        ...prev,
        fromDeviceId: nextFromDeviceId,
        fromPin: nextFromPin,
        toDeviceId: nextToDeviceId,
        toPin: nextToPin,
      };
    });
  }, [devices, editingWireId]);

  // ============================================================================
  // 4. QUẢN LÝ THIẾT BỊ (ADD / EDIT / DUPLICATE / DELETE / PRESETS)
  // ============================================================================

  const openAddDeviceModal = useCallback(() => {
    const defaultType = 'contactor';
    const lib = COMPONENT_MAP[defaultType];
    setEditingDeviceId(null);
    setDeviceForm({
      type: defaultType,
      symbol: suggestInitialSymbolForType(defaultType, devices),
      name: '',
      customTypeLabel: '',
      model: lib.defaultModel,
      unit: lib.unit,
      pinsText: lib.pins.join(', '),
    });
    setDeviceFormError('');
    setDeviceModalOpen(true);
  }, [devices]);

  const openEditDeviceModal = useCallback((device) => {
    setEditingDeviceId(device.id);
    setDeviceForm({
      type: device.type || 'custom',
      symbol: device.symbol || '',
      name: device.name || '',
      customTypeLabel: device.customTypeLabel || '',
      model: device.model || '',
      unit: device.unit || 'Cái',
      pinsText: Array.isArray(device.pins) ? device.pins.join(', ') : '',
    });
    setDeviceFormError('');
    setDeviceModalOpen(true);
  }, []);

  const handleDeviceTypeChange = useCallback(
    (nextType) => {
      const lib = COMPONENT_MAP[nextType] || COMPONENT_MAP.custom;
      const isCustom = nextType === 'custom';
      setDeviceForm((prev) => ({
        ...prev,
        type: nextType,
        symbol: editingDeviceId
          ? prev.symbol
          : suggestInitialSymbolForType(nextType, devices),
        customTypeLabel: isCustom ? prev.customTypeLabel : '',
        model: isCustom
          ? editingDeviceId
            ? prev.model
            : ''
          : lib.defaultModel,
        unit: lib.unit,
        pinsText: lib.pins.join(', '),
      }));
    },
    [devices, editingDeviceId]
  );

  const handleSaveDevice = useCallback(
    (e) => {
      e.preventDefault();
      const symbol = String(deviceForm.symbol || '')
        .trim()
        .toUpperCase();
      const name = String(deviceForm.name || '').trim();
      const isCustom = deviceForm.type === 'custom';
      const customTypeLabel = isCustom
        ? String(deviceForm.customTypeLabel || '').trim()
        : '';
      const model = String(deviceForm.model || '').trim();
      const unit = String(deviceForm.unit || 'Cái').trim() || 'Cái';
      const pins = parsePinsString(deviceForm.pinsText);

      if (!symbol) {
        setDeviceFormError('Vui lòng nhập Ký hiệu thiết bị (vd: K1, OL1, R1).');
        return;
      }
      const duplicate = devices.some(
        (d) =>
          d.id !== editingDeviceId &&
          String(d.symbol || '').trim().toUpperCase() === symbol
      );
      if (duplicate) {
        setDeviceFormError(`Ký hiệu "${symbol}" đã tồn tại trong tủ.`);
        return;
      }
      if (pins.length === 0) {
        setDeviceFormError(
          'Vui lòng khai báo ít nhất 1 chân kết nối (cách nhau bằng dấu phẩy).'
        );
        return;
      }

      const lib = COMPONENT_MAP[deviceForm.type] || COMPONENT_MAP.custom;
      const finalName = isCustom
        ? name || customTypeLabel || `Thiết bị ${symbol}`
        : name || lib.label;

      if (editingDeviceId) {
        setState((prev) => ({
          ...prev,
          devices: (prev.devices || []).map((d) =>
            d.id === editingDeviceId
              ? {
                  ...d,
                  type: deviceForm.type,
                  symbol,
                  name: finalName,
                  customTypeLabel,
                  model,
                  unit,
                  pins,
                }
              : d
          ),
        }));
        showToast(
          true,
          `Đã cập nhật thiết bị ${symbol} — ${finalName} (đồng bộ trên toàn bộ dây nối).`
        );
      } else {
        const newDevice = {
          id: uid('dev'),
          type: deviceForm.type,
          symbol,
          name: finalName,
          customTypeLabel,
          model,
          unit,
          pins,
        };
        setState((prev) => ({
          ...prev,
          devices: [...(prev.devices || []), newDevice],
        }));
        showToast(true, `Đã thêm thiết bị ${symbol} — ${finalName}.`);
      }

      setDeviceModalOpen(false);
    },
    [deviceForm, devices, editingDeviceId, setState, showToast]
  );

  const handleDuplicateDevice = useCallback(
    (device) => {
      const nextSymbol = getNextSymbol(device.symbol, devices);
      const copyDevice = {
        ...device,
        id: uid('dev'),
        symbol: nextSymbol,
        name: device.name
          ? device.name.replace(/(\d+)\s*$/, (_, n) => String(Number(n) + 1))
          : nextSymbol,
        pins: [...(device.pins || [])],
      };
      setState((prev) => ({
        ...prev,
        devices: [...(prev.devices || []), copyDevice],
      }));
      showToast(true, `Đã nhân bản ${device.symbol} → ${nextSymbol}.`);
    },
    [devices, setState, showToast]
  );

  const requestDeleteDevice = useCallback(
    (device) => {
      const attachedCount = wires.filter(
        (w) => w.fromDeviceId === device.id || w.toDeviceId === device.id
      ).length;
      if (attachedCount > 0) {
        setDeleteDeviceConfirm({ device, wireCount: attachedCount });
        return;
      }
      setState((prev) => ({
        ...prev,
        devices: (prev.devices || []).filter((d) => d.id !== device.id),
      }));
      showToast(true, `Đã xóa thiết bị ${device.symbol}.`);
    },
    [wires, setState, showToast]
  );

  const confirmDeleteDevice = useCallback(() => {
    if (!deleteDeviceConfirm) return;
    const { device, wireCount } = deleteDeviceConfirm;
    setState((prev) => ({
      ...prev,
      devices: (prev.devices || []).filter((d) => d.id !== device.id),
      wires: (prev.wires || []).filter(
        (w) => w.fromDeviceId !== device.id && w.toDeviceId !== device.id
      ),
    }));
    if (fieldDeviceFilter === device.id) {
      setFieldDeviceFilter('all');
    }
    setDeleteDeviceConfirm(null);
    showToast(
      true,
      `Đã xóa thiết bị ${device.symbol} và dọn ${wireCount} sợi dây liên quan.`
    );
  }, [deleteDeviceConfirm, fieldDeviceFilter, setState, showToast]);

  const applyPreset = useCallback(
    (presetKey, mode = 'replace') => {
      const built =
        presetKey === 'dual'
          ? buildPresetDualAlternatingPumps()
          : buildPresetSinglePump();

      if (mode === 'append' && devices.length > 0) {
        const runningDevices = [...devices];
        const remappedDevices = [];
        built.devices.forEach((d) => {
          const exists = runningDevices.some(
            (ex) =>
              String(ex.symbol || '').toUpperCase() ===
              String(d.symbol || '').toUpperCase()
          );
          const finalSymbol = exists
            ? getNextSymbol(d.symbol, runningDevices)
            : d.symbol;
          const nextDev = { ...d, symbol: finalSymbol };
          runningDevices.push(nextDev);
          remappedDevices.push(nextDev);
        });

        setState((prev) => ({
          ...prev,
          devices: [...(prev.devices || []), ...remappedDevices],
          wires: [...(prev.wires || []), ...built.wires],
        }));
        showToast(
          true,
          `Đã thêm nối tiếp ${remappedDevices.length} thiết bị và ${built.wires.length} sợi dây từ mạch mẫu.`
        );
      } else {
        setState((prev) => ({
          ...prev,
          panelName: built.panelName,
          devices: built.devices,
          wires: built.wires,
        }));
        setWireForm((prev) => ({
          ...prev,
          ferrule: suggestNextFerrule(built.wires),
        }));
        showToast(
          true,
          `Đã nạp mạch mẫu "${built.panelName}" (${built.devices.length} thiết bị, ${built.wires.length} sợi dây).`
        );
      }
      setPresetPrompt(null);
    },
    [devices, setState, showToast]
  );

  const handlePresetClick = useCallback(
    (presetKey, title) => {
      if (devices.length === 0 && wires.length === 0) {
        applyPreset(presetKey, 'replace');
      } else {
        setPresetPrompt({ key: presetKey, title });
      }
    },
    [devices.length, wires.length, applyPreset]
  );

  // ============================================================================
  // 5. ĐẤU NỐI CHÂN THIẾT BỊ (FROM – TO WIRING BUILDER)
  // ============================================================================

  const effectiveFromDevice =
    deviceMap.get(wireForm.fromDeviceId) || devices[0] || null;
  const effectiveToDevice =
    deviceMap.get(wireForm.toDeviceId) || devices[1] || devices[0] || null;
  const effectiveFromDeviceId = effectiveFromDevice?.id || '';
  const effectiveToDeviceId = effectiveToDevice?.id || '';
  const effectiveFromPin =
    effectiveFromDevice?.pins?.includes(wireForm.fromPin)
      ? wireForm.fromPin
      : effectiveFromDevice?.pins?.[0] || '';
  const effectiveToPin =
    effectiveToDevice?.pins?.includes(wireForm.toPin)
      ? wireForm.toPin
      : effectiveToDevice &&
          effectiveFromDevice &&
          effectiveToDevice.id === effectiveFromDevice.id &&
          effectiveToDevice.pins?.length > 1
        ? effectiveToDevice.pins.find((p) => p !== effectiveFromPin) ||
          effectiveToDevice.pins[0] ||
          ''
        : effectiveToDevice?.pins?.[0] || '';

  const selectedFromDevice = effectiveFromDevice;
  const selectedToDevice = effectiveToDevice;

  const fromCurrentCount =
    effectiveFromDeviceId && effectiveFromPin
      ? pinWireCountMap.get(`${effectiveFromDeviceId}::${effectiveFromPin}`) || 0
      : 0;
  const toCurrentCount =
    effectiveToDeviceId && effectiveToPin
      ? pinWireCountMap.get(`${effectiveToDeviceId}::${effectiveToPin}`) || 0
      : 0;

  // Projected wire count if user submits the current wireForm
  const editingOriginalWire = editingWireId
    ? wires.find((w) => w.id === editingWireId) || null
    : null;
  const projectedFromCount =
    fromCurrentCount +
    (editingOriginalWire &&
    editingOriginalWire.fromDeviceId === effectiveFromDeviceId &&
    editingOriginalWire.fromPin === effectiveFromPin
      ? 0
      : 1);
  const projectedToCount =
    toCurrentCount +
    (editingOriginalWire &&
    editingOriginalWire.toDeviceId === effectiveToDeviceId &&
    editingOriginalWire.toPin === effectiveToPin
      ? 0
      : 1);

  const handleSelectFromDevice = useCallback(
    (devId) => {
      const dev = deviceMap.get(devId);
      setWireFormError('');
      setWireForm((prev) => ({
        ...prev,
        fromDeviceId: devId,
        fromPin: dev?.pins?.[0] || '',
      }));
    },
    [deviceMap]
  );

  const handleSelectToDevice = useCallback(
    (devId) => {
      const dev = deviceMap.get(devId);
      setWireFormError('');
      setWireForm((prev) => ({
        ...prev,
        toDeviceId: devId,
        toPin: dev?.pins?.[0] || '',
      }));
    },
    [deviceMap]
  );

  const resetWireForm = useCallback(
    (latestWires) => {
      setEditingWireId(null);
      setWireFormError('');
      setWireForm((prev) => ({
        ...prev,
        ferrule: suggestNextFerrule(latestWires ?? wires),
        note: '',
      }));
    },
    [wires]
  );

  const showWireSuccessBanner = useCallback((message) => {
    setWireFormSuccess(message);
    if (wireSuccessTimerRef.current) {
      window.clearTimeout(wireSuccessTimerRef.current);
    }
    wireSuccessTimerRef.current = window.setTimeout(() => {
      setWireFormSuccess('');
      wireSuccessTimerRef.current = null;
    }, 3500);
  }, []);

  const handleSaveWire = useCallback(
    (e) => {
      if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      setWireFormSuccess('');

      if (devices.length === 0) {
        setWireFormError(
          'Chưa có thiết bị nào trong tủ. Vui lòng bấm "Thêm thiết bị" hoặc nạp mạch mẫu trước khi tạo dây nối.'
        );
        return;
      }

      if (!effectiveFromDeviceId || !effectiveFromPin) {
        setWireFormError('Vui lòng chọn đầy đủ Thiết bị nguồn và Chân nguồn (TỪ).');
        return;
      }
      if (!effectiveToDeviceId || !effectiveToPin) {
        setWireFormError('Vui lòng chọn đầy đủ Thiết bị đích và Chân đích (ĐẾN).');
        return;
      }
      if (
        effectiveFromDeviceId === effectiveToDeviceId &&
        effectiveFromPin === effectiveToPin
      ) {
        setWireFormError(
          'Chân nguồn và Chân đích đang trùng đúng 1 chân trên cùng thiết bị. Vui lòng chọn thiết bị hoặc chân đích khác.'
        );
        return;
      }

      const rawLenStr = String(wireForm.lengthM ?? '')
        .trim()
        .replace(',', '.');
      let safeLen = 0.8;
      if (rawLenStr !== '') {
        const parsedLen = Number(rawLenStr);
        if (!Number.isFinite(parsedLen) || parsedLen <= 0) {
          setWireFormError('Chiều dài ước tính phải là số dương lớn hơn 0 (m).');
          return;
        }
        safeLen = Number(parsedLen.toFixed(2));
      }

      const ferrule =
        String(wireForm.ferrule || '').trim() || suggestNextFerrule(wires);

      const payload = {
        ferrule,
        wireTypeId: WIRE_OPTION_MAP[wireForm.wireTypeId]
          ? wireForm.wireTypeId
          : 'red_1.5',
        fromDeviceId: effectiveFromDeviceId,
        fromPin: effectiveFromPin,
        toDeviceId: effectiveToDeviceId,
        toPin: effectiveToPin,
        lengthM: safeLen,
        note: String(wireForm.note || '').trim(),
      };

      const fromLabel = `${effectiveFromDevice?.symbol || ''} [${effectiveFromPin}]`;
      const toLabel = `${effectiveToDevice?.symbol || ''} [${effectiveToPin}]`;

      if (editingWireId) {
        const nextWiresPreview = wires.map((w) =>
          w.id === editingWireId ? { ...w, ...payload } : w
        );
        setState((prev) => ({
          ...prev,
          wires: (Array.isArray(prev?.wires) ? prev.wires : []).map((w) =>
            w.id === editingWireId ? { ...w, ...payload } : w
          ),
        }));
        resetWireForm(nextWiresPreview);
        showWireSuccessBanner(
          `Đã cập nhật dây nối ${ferrule} (${fromLabel} → ${toLabel}).`
        );
        showToast(true, `Đã cập nhật sợi dây ${ferrule}.`);
      } else {
        const newWire = {
          id: `wire-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...payload,
          done: false,
        };
        const nextWiresPreview = [...wires, newWire];
        setState((prev) => ({
          ...prev,
          wires: [...(Array.isArray(prev?.wires) ? prev.wires : []), newWire],
        }));
        resetWireForm(nextWiresPreview);
        showWireSuccessBanner(
          `Đã thêm dây nối thành công: ${ferrule} (${fromLabel} → ${toLabel}).`
        );
        showToast(true, `Đã thêm dây nối thành công (${ferrule}).`);
      }
    },
    [
      devices.length,
      effectiveFromDevice,
      effectiveToDevice,
      effectiveFromDeviceId,
      effectiveFromPin,
      effectiveToDeviceId,
      effectiveToPin,
      wireForm,
      wires,
      editingWireId,
      setState,
      resetWireForm,
      showWireSuccessBanner,
      showToast,
    ]
  );

  const handleEditWire = useCallback((wire) => {
    setEditingWireId(wire.id);
    setWireForm({
      ferrule: wire.ferrule || '',
      wireTypeId: wire.wireTypeId || 'red_1.5',
      fromDeviceId: wire.fromDeviceId || '',
      fromPin: wire.fromPin || '',
      toDeviceId: wire.toDeviceId || '',
      toPin: wire.toPin || '',
      lengthM: String(wire.lengthM ?? 0.8),
      note: wire.note || '',
    });
    setWireFormError('');
  }, []);

  const handleDuplicateWire = useCallback(
    (wire) => {
      const isCommonLabel = !/^#?\d+$/.test(String(wire.ferrule || '').trim());
      const nextFerrule = isCommonLabel
        ? wire.ferrule
        : suggestNextFerrule(wires);
      const clone = {
        ...wire,
        id: uid('wire'),
        ferrule: nextFerrule,
        done: false,
      };
      setState((prev) => {
        const list = prev.wires || [];
        const idx = list.findIndex((w) => w.id === wire.id);
        if (idx < 0) return { ...prev, wires: [...list, clone] };
        const copy = [...list];
        copy.splice(idx + 1, 0, clone);
        return { ...prev, wires: copy };
      });
      showToast(
        true,
        `Đã nhân bản dây ${wire.ferrule} → ${nextFerrule} (có thể sửa nhanh chân đích).`
      );
    },
    [wires, setState, showToast]
  );

  const handleMoveWire = useCallback(
    (wireId, direction) => {
      setState((prev) => {
        const list = [...(prev.wires || [])];
        const idx = list.findIndex((w) => w.id === wireId);
        if (idx < 0) return prev;
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= list.length) return prev;
        const temp = list[idx];
        list[idx] = list[targetIdx];
        list[targetIdx] = temp;
        return { ...prev, wires: list };
      });
    },
    [setState]
  );

  const handleDeleteWire = useCallback(
    (wireId) => {
      setState((prev) => ({
        ...prev,
        wires: (prev.wires || []).filter((w) => w.id !== wireId),
      }));
      if (editingWireId === wireId) {
        resetWireForm();
      }
    },
    [editingWireId, resetWireForm, setState]
  );

  const handleToggleWireDone = useCallback(
    (wireId) => {
      setState((prev) => ({
        ...prev,
        wires: (prev.wires || []).map((w) =>
          w.id === wireId ? { ...w, done: !w.done } : w
        ),
      }));
    },
    [setState]
  );

  const handleMarkAllWires = useCallback(
    (doneFlag) => {
      setState((prev) => ({
        ...prev,
        wires: (prev.wires || []).map((w) => ({ ...w, done: doneFlag })),
      }));
    },
    [setState]
  );

  const handleToggleChecklist = useCallback(
    (chkId) => {
      setState((prev) => {
        const base =
          Array.isArray(prev.checklist) && prev.checklist.length > 0
            ? prev.checklist
            : DEFAULT_COLD_TEST_CHECKLIST;
        return {
          ...prev,
          checklist: base.map((item) =>
            item.id === chkId ? { ...item, checked: !item.checked } : item
          ),
        };
      });
    },
    [setState]
  );

  // ============================================================================
  // 6. TIẾN ĐỘ THI CÔNG & BỘ LỌC HIỆN TRƯỜNG
  // ============================================================================

  const progressStats = useMemo(() => {
    const total = wires.length;
    const done = wires.filter((w) => Boolean(w.done)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const chkDone = checklist.filter((c) => c.checked).length;
    return { total, done, pct, chkDone, chkTotal: checklist.length };
  }, [wires, checklist]);

  const filteredFieldWires = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    return wires.filter((w) => {
      if (
        fieldDeviceFilter !== 'all' &&
        w.fromDeviceId !== fieldDeviceFilter &&
        w.toDeviceId !== fieldDeviceFilter
      ) {
        return false;
      }
      if (fieldStatusFilter === 'done' && !w.done) return false;
      if (fieldStatusFilter === 'pending' && w.done) return false;
      if (q) {
        const fromDev = deviceMap.get(w.fromDeviceId);
        const toDev = deviceMap.get(w.toDeviceId);
        const wireOpt = WIRE_OPTION_MAP[w.wireTypeId] || WIRE_OPTIONS[0];
        const haystack = [
          w.ferrule,
          fromDev?.symbol,
          fromDev?.name,
          fromDev?.customTypeLabel,
          w.fromPin,
          toDev?.symbol,
          toDev?.name,
          toDev?.customTypeLabel,
          w.toPin,
          wireOpt.label,
          w.note,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [wires, fieldDeviceFilter, fieldStatusFilter, fieldSearch, deviceMap]);

  // ============================================================================
  // 7. TỔNG HỢP VẬT TƯ THI CÔNG (REAL-TIME MATERIALS SUMMARY)
  // ============================================================================

  const materialsSummary = useMemo(() => {
    // Nhóm 1: Thiết bị đóng cắt & điều khiển
    // - Thiết bị chuẩn thư viện: gom theo Type + Model + Unit
    // - Thiết bị tùy chỉnh (custom): gom theo Tên riêng + Model + Unit để tách biệt từng linh kiện đặc thù
    const devGroupMap = new Map();
    devices.forEach((d) => {
      const lib = COMPONENT_MAP[d.type] || COMPONENT_MAP.custom;
      const isCustom = d.type === 'custom';
      const displayName = getDeviceDisplayName(d);
      const customCategory = String(d.customTypeLabel || '').trim();
      const modelKey =
        String(d.model || '').trim() || (isCustom ? '—' : lib.defaultModel);
      const unitKey = String(d.unit || lib.unit || 'Cái').trim();
      const groupLabel = isCustom ? displayName : lib.label;
      const groupCategory = isCustom
        ? customCategory || lib.category
        : lib.category;
      const groupKey = isCustom
        ? `custom::${displayName.toLowerCase()}::${modelKey.toLowerCase()}::${unitKey.toLowerCase()}`
        : `${d.type}::${modelKey.toLowerCase()}::${unitKey.toLowerCase()}`;

      if (!devGroupMap.has(groupKey)) {
        devGroupMap.set(groupKey, {
          key: groupKey,
          type: d.type,
          typeLabel: groupLabel,
          category: groupCategory,
          model: modelKey,
          unit: unitKey,
          quantity: 0,
          symbols: [],
        });
      }
      const entry = devGroupMap.get(groupKey);
      entry.quantity += 1;
      entry.symbols.push(d.symbol);
    });
    const deviceGroups = Array.from(devGroupMap.values()).sort((a, b) =>
      a.typeLabel.localeCompare(b.typeLabel, 'vi')
    );

    // Nhóm 2: Dây điện đấu nối (gom theo Màu + Tiết diện)
    const wireGroupMap = new Map();
    wires.forEach((w) => {
      const opt = WIRE_OPTION_MAP[w.wireTypeId] || WIRE_OPTIONS[0];
      const len = Math.max(0, Number(w.lengthM) || 0);
      if (!wireGroupMap.has(opt.id)) {
        wireGroupMap.set(opt.id, {
          id: opt.id,
          label: opt.label,
          color: opt.color,
          section: opt.section,
          swatch: opt.swatch,
          isPE: Boolean(opt.isPE),
          wireCount: 0,
          netLengthM: 0,
          buyLengthM: 0,
        });
      }
      const entry = wireGroupMap.get(opt.id);
      entry.wireCount += 1;
      entry.netLengthM += len;
    });
    const wireGroups = Array.from(wireGroupMap.values()).map((wg) => ({
      ...wg,
      netLengthM: Number(wg.netLengthM.toFixed(2)),
      buyLengthM: Math.ceil(wg.netLengthM * 1.15),
    }));

    const totalNetWireM = wireGroups.reduce((s, g) => s + g.netLengthM, 0);
    const totalBuyWireM = wireGroups.reduce((s, g) => s + g.buyLengthM, 0);

    // Nhóm 3: Vật tư phụ tự động ước tính
    const totalWireEnds = wires.length * 2;
    const cosPacks = totalWireEnds > 0 ? Math.ceil(totalWireEnds / 100) : 0;
    const cosRoundedQty = cosPacks * 100;
    const dominoPinsTotal = devices
      .filter((d) => d.type === 'domino')
      .reduce((sum, d) => sum + (Array.isArray(d.pins) ? d.pins.length : 0), 0);
    const dominoBarCount = devices.filter((d) => d.type === 'domino').length;

    const accessories = [
      {
        id: 'ACC-COS',
        name: 'Đầu cos pin / chĩa bọc nhựa (1.0–2.5 mm²)',
        specs: `Ước tính ${totalWireEnds} đầu cos (${wires.length} sợi × 2 đầu), làm tròn theo gói 100 cái`,
        unit: 'Gói (100 cái)',
        quantity: cosPacks,
        rawCountText: `${cosRoundedQty} cái (${cosPacks} gói)`,
      },
      {
        id: 'ACC-FERRULE',
        name: 'Ống lồng đánh số đầu dây PVC',
        specs: `Đánh mã hai đầu cho ${wires.length} sợi dây (${totalWireEnds} đoạn ống lồng)`,
        unit: 'Đoạn',
        quantity: totalWireEnds,
        rawCountText: `${totalWireEnds} đoạn`,
      },
      {
        id: 'ACC-DOMINO',
        name: 'Cầu đấu Domino (chân kết nối khai báo)',
        specs:
          dominoBarCount > 0
            ? `${dominoBarCount} thanh cầu đấu đã khai báo (tổng ${dominoPinsTotal} chân)`
            : 'Chưa khai báo cầu đấu Domino trong tủ',
        unit: 'Chân',
        quantity: dominoPinsTotal,
        rawCountText: `${dominoPinsTotal} chân (${dominoBarCount} thanh)`,
      },
    ];

    return {
      deviceGroups,
      wireGroups,
      totalNetWireM: Number(totalNetWireM.toFixed(2)),
      totalBuyWireM,
      accessories,
    };
  }, [devices, wires]);

  // ============================================================================
  // 8. XUẤT CSV (EXCEL) & ĐẨY SANG BOM DỰ ÁN + IN BÁO CÁO A4
  // ============================================================================

  const handleExportMaterialsCsv = useCallback(() => {
    const headers = [
      'Nhóm vật tư',
      'Tên vật tư / Chủng loại',
      'Model / Quy cách kỹ thuật',
      'Ký hiệu / Ghi chú',
      'ĐVT',
      'Số lượng dự toán',
    ];
    const rows = [];

    materialsSummary.deviceGroups.forEach((g) => {
      rows.push([
        '1. Thiết bị đóng cắt & điều khiển',
        g.typeLabel,
        g.model,
        `Ký hiệu: ${g.symbols.join(', ')}`,
        g.unit,
        g.quantity,
      ]);
    });

    materialsSummary.wireGroups.forEach((w) => {
      rows.push([
        '2. Dây điện đấu nối (+15% dự phòng)',
        `Dây điện mềm màu ${w.color}`,
        `Tiết diện ${w.section} (${w.wireCount} sợi, dài thực tế ${w.netLengthM} m)`,
        'Đã cộng +15% dự phòng cắt uốn',
        'Mét',
        w.buyLengthM,
      ]);
    });

    materialsSummary.accessories.forEach((a) => {
      if (a.quantity <= 0) return;
      rows.push([
        '3. Vật tư phụ đấu nối',
        a.name,
        a.specs,
        a.rawCountText,
        a.unit,
        a.quantity,
      ]);
    });

    if (rows.length === 0) {
      showToast(false, 'Chưa có vật tư nào để xuất CSV.');
      return;
    }

    const csvLines = [headers, ...rows].map((line) =>
      line.map(escapeCsvCell).join(',')
    );
    const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `omniEco-vat-tu-tu-dien-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(true, `Đã xuất file CSV vật tư tủ điện (${rows.length} dòng).`);
  }, [materialsSummary, showToast]);

  const bomPushPreviewItems = useMemo(() => {
    const items = [];
    const unitProcess = 'Tủ điện điều khiển';

    materialsSummary.deviceGroups.forEach((g, idx) => {
      const customSlug =
        g.type === 'custom'
          ? String(g.typeLabel || '')
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[đĐ]/g, 'd')
              .replace(/[^a-zA-Z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '')
              .toUpperCase()
              .slice(0, 24) || `ITEM-${idx + 1}`
          : '';
      const itemId =
        g.type === 'custom'
          ? `PANEL-CUSTOM-${customSlug}-${idx + 1}`
          : `PANEL-DEV-${g.type.toUpperCase()}-${idx + 1}`;

      items.push({
        id: itemId,
        code: `TD-TB-${idx + 1}`,
        unitProcess,
        category: g.category || 'Tủ điện điều khiển',
        name: g.typeLabel,
        specs: g.model === '—' ? '' : g.model,
        power: 0,
        brand: '',
        unit: g.unit || 'Cái',
        quantity: g.quantity,
        note: `${panelName} · Ký hiệu: ${g.symbols.join(', ')}`,
      });
    });

    materialsSummary.wireGroups.forEach((w) => {
      items.push({
        id: `PANEL-WIRE-${w.id.toUpperCase()}`,
        code: `TD-DAY-${w.id.toUpperCase()}`,
        unitProcess,
        category: 'Dây cáp & Phụ kiện tủ điện',
        name: `Dây điện đấu tủ màu ${w.color} (${w.section})`,
        specs: `Tiết diện ${w.section} · ${w.wireCount} sợi (thực tế ${w.netLengthM} m + 15% dự phòng)`,
        power: 0,
        brand: 'Cadivi / Tương đương',
        unit: 'Mét',
        quantity: w.buyLengthM,
        note: panelName,
      });
    });

    materialsSummary.accessories.forEach((a) => {
      if (a.quantity <= 0) return;
      items.push({
        id: `PANEL-${a.id}`,
        code: `TD-${a.id}`,
        unitProcess,
        category: 'Dây cáp & Phụ kiện tủ điện',
        name: a.name,
        specs: a.specs,
        power: 0,
        brand: '',
        unit: a.unit,
        quantity: a.quantity,
        note: panelName,
      });
    });

    return items;
  }, [materialsSummary, panelName]);

  const confirmPushToProjectBom = useCallback(() => {
    if (bomPushPreviewItems.length === 0) {
      setPushBomModalOpen(false);
      showToast(false, 'Chưa có vật tư tủ điện để đẩy sang BOM.');
      return;
    }

    const bomKey = getProcurementStorageKey(activeProjectId);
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

    bomPushPreviewItems.forEach((incoming) => {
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
          bomId: merged[idx].bomId || createBomId(),
        };
        updatedCount += 1;
      } else {
        merged.push({
          bomId: createBomId(),
          ...incoming,
        });
        addedCount += 1;
      }
    });

    const saved = safeSetItem(bomKey, JSON.stringify(merged));
    setPushBomModalOpen(false);
    if (saved) {
      showToast(
        true,
        `Đã đồng bộ ${addedCount + updatedCount} mục vật tư vào BOM Dự án (thêm mới ${addedCount}, cập nhật ${updatedCount}) dưới hạng mục "Tủ điện điều khiển".`,
        '/mua-sam'
      );
    } else {
      showToast(false, 'Không thể lưu vào BOM Dự án do bộ nhớ trình duyệt đầy.');
    }
  }, [activeProjectId, bomPushPreviewItems, showToast]);

  const handlePrintReport = useCallback(() => {
    openPrintModal(`Thi công & Đấu nối ${panelName}`);
  }, [openPrintModal, panelName]);

  // Helper render wire swatch
  const renderWireBadge = (wireTypeId, compact = false) => {
    const opt = WIRE_OPTION_MAP[wireTypeId] || WIRE_OPTIONS[0];
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
        <span
          aria-hidden="true"
          className="inline-block h-3 w-3 rounded-full border border-slate-500/70 shrink-0"
          style={
            opt.isPE
              ? {
                  background:
                    'linear-gradient(135deg, #22c55e 50%, #eab308 50%)',
                }
              : { backgroundColor: opt.swatch }
          }
        />
        <span className={compact ? 'truncate' : ''}>{opt.label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* ==================================================================== */}
      {/* SCREEN UI (Ẩn hoàn toàn khi In A4 — dùng khu vực in chuẩn bên dưới) */}
      {/* ==================================================================== */}
      <div className="print:hidden space-y-6">
        {/* Header Bar */}
        <section className="rounded-xl bg-slate-800/80 border border-slate-700/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                <Cable className="h-4 w-4 shrink-0" />
                <span>Cơ điện MEP &amp; Điện Tự động hóa</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">
                Trợ lý Đấu nối Tủ điện Điều khiển
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Quản lý linh kiện tủ điện, đấu nối chân-tới-chân (From–To) chống quá tải đầu cos, thi công hiện trường, in A4 và bóc tách vật tư BOM.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPinoutModalOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-xs sm:text-sm font-medium text-sky-300 transition-colors cursor-pointer"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>Sơ đồ chân</span>
              </button>

              <button
                type="button"
                onClick={handlePrintReport}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>In Báo cáo A4</span>
              </button>
            </div>
          </div>

          {/* Tên tủ điện + Nạp mạch mẫu nhanh */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-700/70">
            <div className="lg:col-span-5">
              <label
                htmlFor="panel-name-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
              >
                Tên tủ điện dự án ({currentProject?.name || 'Dự án mặc định'})
              </label>
              <input
                id="panel-name-input"
                type="text"
                value={panelName}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, panelName: e.target.value }))
                }
                placeholder="VD: Tủ điện Điều khiển Trạm XLNT 500 m³/ngày"
                className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-end">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Nạp nhanh mạch mẫu chuẩn
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handlePresetClick(
                      'single',
                      'Mạch Bơm đơn M-O-A + Bảo vệ pha + E-Stop + Phao'
                    )
                  }
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/60 text-xs font-medium text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>Mạch Bơm đơn M-O-A + BVP + E-Stop + Phao</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handlePresetClick(
                      'dual',
                      'Mạch Cặp bơm luân phiên + Dự phòng lỗi'
                    )
                  }
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/60 text-xs font-medium text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>Mạch Cặp bơm luân phiên + Dự phòng lỗi</span>
                </button>
              </div>
            </div>
          </div>

          {/* KPI Quick Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 px-3 py-2">
              <div className="text-[11px] text-slate-400">Thiết bị trong tủ</div>
              <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                {devices.length}{' '}
                <span className="text-xs font-sans font-normal text-slate-400">
                  linh kiện
                </span>
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 px-3 py-2">
              <div className="text-[11px] text-slate-400">Tổng dây đấu nối</div>
              <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {wires.length}{' '}
                <span className="text-xs font-sans font-normal text-slate-400">
                  sợi ({materialsSummary.totalNetWireM.toFixed(1)} m)
                </span>
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-slate-700/70 px-3 py-2">
              <div className="text-[11px] text-slate-400">Tiến độ thi công</div>
              <div className="font-mono text-lg font-bold text-sky-400 tabular-nums">
                {progressStats.pct}%{' '}
                <span className="text-xs font-sans font-normal text-slate-400">
                  ({progressStats.done}/{progressStats.total})
                </span>
              </div>
            </div>
            <div
              className={`rounded-lg border px-3 py-2 ${
                overloadedTerminals.length > 0
                  ? 'bg-amber-500/15 border-amber-500/40'
                  : 'bg-slate-900/70 border-slate-700/70'
              }`}
            >
              <div className="text-[11px] text-slate-400">Cảnh báo đầu cos ≥3 dây</div>
              <div
                className={`font-mono text-lg font-bold tabular-nums ${
                  overloadedTerminals.length > 0
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {overloadedTerminals.length}{' '}
                <span className="text-xs font-sans font-normal text-slate-400">
                  {overloadedTerminals.length > 0 ? 'chân quá tải' : 'đạt chuẩn'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Inline Notice Banner */}
        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${
              notice.ok
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-red-500/15 border-red-500/40 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {notice.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{notice.message}</span>
              {notice.linkTo && (
                <Link
                  to={notice.linkTo}
                  className="underline font-semibold text-emerald-300 hover:text-emerald-200 ml-1"
                >
                  Mở BOM Dự án →
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Đóng thông báo"
              className="p-1 rounded hover:bg-slate-800/60 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Global Overload Warning Alert if any terminal has >= 3 wires */}
        {overloadedTerminals.length > 0 && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">
                Phát hiện {overloadedTerminals.length} chân thiết bị đang đấu ≥3 dây — nên tách qua cầu đấu Domino để tránh lỏng cos &amp; phát nhiệt:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {overloadedTerminals.map((t) => (
                  <span
                    key={t.key}
                    className="inline-flex items-center gap-1 rounded bg-slate-900/80 border border-amber-500/40 px-2 py-0.5 font-mono text-xs text-amber-300"
                  >
                    {t.symbol} [{t.pin}] · {t.count} dây
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3 Main Tabs + Bộ chuyển đổi chế độ hiển thị Bảng / Thẻ */}
        <div className="print:hidden flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Chức năng Trợ lý Đấu nối Tủ điện"
            className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-slate-800/80 p-1.5 border border-slate-700/80"
          >
            {[
              {
                id: 'design',
                label: '1. Thiết bị & Đấu dây',
                count: `${devices.length} TB · ${wires.length} dây`,
                icon: Wrench,
              },
              {
                id: 'field',
                label: '2. Thi công Hiện trường',
                count: `${progressStats.done}/${progressStats.total} (${progressStats.pct}%)`,
                icon: ClipboardCheck,
              },
              {
                id: 'materials',
                label: '3. Tổng hợp Vật tư & BOM',
                count: `${materialsSummary.deviceGroups.length + materialsSummary.wireGroups.length} nhóm`,
                icon: Package,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between sm:justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-mono shrink-0 ${
                      isActive
                        ? 'bg-emerald-700/80 text-emerald-50'
                        : 'bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Thanh chuyển đổi chế độ Bảng / Thẻ (đồng bộ phong cách ProcurementList) */}
          <div
            role="group"
            aria-label="Chuyển đổi chế độ hiển thị Bảng và Thẻ"
            className="print:hidden inline-flex items-center gap-1 self-end xl:self-auto rounded-xl bg-slate-800/80 border border-slate-700/80 p-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              title="Xem dạng Bảng (Table)"
              className={`cursor-pointer select-none inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Table className="h-4 w-4 pointer-events-none shrink-0" />
              <span className="pointer-events-none">Bảng</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              title="Xem dạng Thẻ (Card Grid)"
              className={`cursor-pointer select-none inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <LayoutGrid className="h-4 w-4 pointer-events-none shrink-0" />
              <span className="pointer-events-none">Thẻ</span>
            </button>
          </div>
        </div>

        {/* ================================================================ */}
        {/* TAB 1: QUẢN LÝ THIẾT BỊ & TẠO DÂY ĐẤU NỐI FROM – TO              */}
        {/* ================================================================ */}
        {activeTab === 'design' && (
          <div className="space-y-6">
            {/* PHẦN A: DANH SÁCH THIẾT BỊ TRONG TỦ */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-slate-900/70 border-b border-slate-700/80">
                <div>
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Layers className="h-4 w-4 text-emerald-400" />
                    <span>Danh sách Thiết bị trong tủ ({devices.length})</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Thêm linh kiện từ thư viện chuẩn 15 loại, chỉnh sửa chân hoặc nhân bản nhanh (K1 → K2).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openAddDeviceModal}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm thiết bị</span>
                </button>
              </div>

              {devices.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <Zap className="h-9 w-9 text-slate-600 mx-auto" />
                  <p className="text-sm text-slate-300 font-medium">
                    Tủ điện chưa có thiết bị nào.
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Bấm <strong>&ldquo;Thêm thiết bị&rdquo;</strong> để tự lắp ghép từng linh kiện hoặc chọn 1 trong 2 nút <strong>Nạp nhanh mạch mẫu</strong> phía trên.
                  </p>
                </div>
              ) : (
                <>
                  {/* Chế độ Dạng Bảng (Table) */}
                  <div
                    className={
                      viewMode === 'table'
                        ? 'overflow-x-auto'
                        : 'hidden print:block overflow-x-auto'
                    }
                  >
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-900/70 border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-3 font-semibold w-10">#</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            Ký hiệu
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Tên &amp; Chủng loại
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Quy cách / Model
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Danh sách chân (Pinout)
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap">
                            Số dây
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/60">
                        {devices.map((dev, idx) => {
                          const subInfo = getDeviceSubtitleInfo(dev);
                          const devWireCount = wires.filter(
                            (w) =>
                              w.fromDeviceId === dev.id || w.toDeviceId === dev.id
                          ).length;
                          const hasOverload = (dev.pins || []).some(
                            (p) =>
                              (pinWireCountMap.get(`${dev.id}::${p}`) || 0) >= 3
                          );

                          return (
                            <tr
                              key={dev.id}
                              className={`transition-colors ${
                                hasOverload
                                  ? 'bg-amber-500/10 hover:bg-amber-500/15'
                                  : 'hover:bg-slate-900/40'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono text-slate-400 align-top">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 align-top whitespace-nowrap">
                                <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 font-mono text-xs sm:text-sm font-bold text-emerald-400">
                                  {dev.symbol}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 align-top min-w-[170px]">
                                <div className="font-semibold text-slate-100">
                                  {subInfo.displayName}
                                </div>
                                {subInfo.tableSubLabel && (
                                  <div className="text-[11px] text-slate-400">
                                    {subInfo.tableSubLabel}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top text-slate-300 min-w-[140px]">
                                {dev.model || '—'}
                              </td>
                              <td className="py-2.5 px-3 align-top min-w-[210px]">
                                <div className="flex flex-wrap gap-1">
                                  {(dev.pins || []).map((pin) => {
                                    const cnt =
                                      pinWireCountMap.get(
                                        `${dev.id}::${pin}`
                                      ) || 0;
                                    return (
                                      <span
                                        key={pin}
                                        title={`${dev.symbol} [${pin}]: ${cnt} dây đang nối`}
                                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] border ${
                                          cnt >= 3
                                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-semibold'
                                            : cnt > 0
                                              ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                                              : 'bg-slate-900 border-slate-700/80 text-slate-400'
                                        }`}
                                      >
                                        <span>{pin}</span>
                                        {cnt > 0 && (
                                          <span className="text-[10px] opacity-85">
                                            ({cnt})
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top text-center whitespace-nowrap">
                                <span className="inline-block text-[11px] font-mono text-slate-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded">
                                  {devWireCount} dây
                                </span>
                              </td>
                              <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditDeviceModal(dev)}
                                    title="Sửa ký hiệu, tên, model hoặc danh sách chân"
                                    aria-label={`Sửa ${dev.symbol}`}
                                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-sky-400 cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateDevice(dev)}
                                    title="Nhân bản nhanh & tự tăng số ký hiệu"
                                    aria-label={`Sao chép ${dev.symbol}`}
                                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-emerald-400 cursor-pointer"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => requestDeleteDevice(dev)}
                                    title="Xóa thiết bị"
                                    aria-label={`Xóa ${dev.symbol}`}
                                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Chế độ Dạng Thẻ (Card Grid — luôn ẩn khi in A4) */}
                  {viewMode === 'grid' && (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 print:hidden">
                      {devices.map((dev) => {
                        const subInfo = getDeviceSubtitleInfo(dev);
                        const devWireCount = wires.filter(
                          (w) =>
                            w.fromDeviceId === dev.id || w.toDeviceId === dev.id
                        ).length;
                        const hasOverload = (dev.pins || []).some(
                          (p) =>
                            (pinWireCountMap.get(`${dev.id}::${p}`) || 0) >= 3
                        );

                        return (
                          <article
                            key={dev.id}
                            className={`rounded-xl bg-slate-900/70 border p-3.5 flex flex-col justify-between gap-3 min-w-0 ${
                              hasOverload
                                ? 'border-amber-500/50'
                                : 'border-slate-700/80'
                            }`}
                          >
                            <div className="space-y-2 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 font-mono text-sm font-bold text-emerald-400 shrink-0">
                                    {dev.symbol}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-slate-100 truncate">
                                      {subInfo.displayName}
                                    </div>
                                    {subInfo.cardSubLabel && (
                                      <div className="text-[11px] text-slate-400 truncate">
                                        {subInfo.cardSubLabel}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <span className="text-[11px] font-mono text-slate-400 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded shrink-0">
                                  {devWireCount} dây
                                </span>
                              </div>

                              {/* Pinout tags with live occupancy */}
                              <div className="flex flex-wrap gap-1">
                                {(dev.pins || []).map((pin) => {
                                  const cnt =
                                    pinWireCountMap.get(`${dev.id}::${pin}`) ||
                                    0;
                                  return (
                                    <span
                                      key={pin}
                                      title={`${dev.symbol} [${pin}]: ${cnt} dây đang nối`}
                                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] border ${
                                        cnt >= 3
                                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-semibold'
                                          : cnt > 0
                                            ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                                            : 'bg-slate-800 border-slate-700/80 text-slate-400'
                                      }`}
                                    >
                                      <span>{pin}</span>
                                      {cnt > 0 && (
                                        <span className="text-[10px] opacity-85">
                                          ({cnt})
                                        </span>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-800">
                              <button
                                type="button"
                                onClick={() => openEditDeviceModal(dev)}
                                title="Sửa ký hiệu, tên, model hoặc danh sách chân"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-sky-300 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicateDevice(dev)}
                                title="Nhân bản nhanh & tự tăng số ký hiệu"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-emerald-300 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                <span>Sao chép</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteDevice(dev)}
                                title="Xóa thiết bị"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-xs text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Xóa</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>

            {/* PHẦN B: THANH TẠO DÂY NỐI NHANH (FROM – TO WIRING BUILDER) */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-slate-900/70 border-b border-slate-700/80">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Cable className="h-4 w-4 text-emerald-400" />
                  <span>
                    {editingWireId
                      ? 'Chỉnh sửa Sợi dây Đấu nối'
                      : 'Tạo Dây nối Nhanh (From – To)'}
                  </span>
                </h2>
                {editingWireId && (
                  <button
                    type="button"
                    onClick={() => resetWireForm()}
                    className="text-xs font-medium text-slate-300 hover:text-white underline cursor-pointer"
                  >
                    Hủy sửa, quay về thêm mới
                  </button>
                )}
              </div>

              <form
                onSubmit={handleSaveWire}
                noValidate
                className="p-4 sm:p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Mã ống lồng */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Mã ống lồng (Ferrule)
                    </label>
                    <input
                      type="text"
                      value={wireForm.ferrule}
                      onChange={(e) => {
                        setWireFormError('');
                        setWireForm((p) => ({ ...p, ferrule: e.target.value }));
                      }}
                      placeholder="#01, L1, N..."
                      className="w-full min-h-[42px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 font-mono text-sm text-emerald-300 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Màu dây & Tiết diện */}
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Màu dây &amp; Tiết diện
                    </label>
                    <select
                      value={wireForm.wireTypeId}
                      onChange={(e) => {
                        setWireFormError('');
                        setWireForm((p) => ({ ...p, wireTypeId: e.target.value }));
                      }}
                      className="w-full min-h-[42px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {WIRE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Chiều dài ước tính */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Chiều dài ước tính (m)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={wireForm.lengthM}
                      onChange={(e) => {
                        setWireFormError('');
                        setWireForm((p) => ({ ...p, lengthM: e.target.value }));
                      }}
                      placeholder="0.8"
                      className="w-full min-h-[42px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Hàng TỪ -> ĐẾN */}
                <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-end">
                  {/* TỪ */}
                  <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-slate-900/60 border border-slate-700/80 p-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                        TỪ — Thiết bị nguồn
                      </label>
                      <select
                        value={effectiveFromDeviceId}
                        onChange={(e) => handleSelectFromDevice(e.target.value)}
                        disabled={devices.length === 0}
                        className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {devices.length === 0 && (
                          <option value="">— Chưa có thiết bị —</option>
                        )}
                        {devices.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.symbol} - {getDeviceDisplayName(d)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                        Chân nguồn
                      </label>
                      <select
                        value={effectiveFromPin}
                        onChange={(e) => {
                          setWireFormError('');
                          setWireForm((p) => ({
                            ...p,
                            fromDeviceId: effectiveFromDeviceId,
                            fromPin: e.target.value,
                          }));
                        }}
                        disabled={!selectedFromDevice}
                        className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {(selectedFromDevice?.pins || []).map((pin) => {
                          const cnt =
                            pinWireCountMap.get(
                              `${selectedFromDevice.id}::${pin}`
                            ) || 0;
                          return (
                            <option key={pin} value={pin}>
                              {pin} {cnt > 0 ? `• ${cnt} dây` : '• trống'}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Mũi tên giữa */}
                  <div className="hidden lg:flex lg:col-span-1 items-center justify-center pb-5 text-emerald-400">
                    <ArrowRight className="h-5 w-5" />
                  </div>

                  {/* ĐẾN */}
                  <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-slate-900/60 border border-slate-700/80 p-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-1">
                        ĐẾN — Thiết bị đích
                      </label>
                      <select
                        value={effectiveToDeviceId}
                        onChange={(e) => handleSelectToDevice(e.target.value)}
                        disabled={devices.length === 0}
                        className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {devices.length === 0 && (
                          <option value="">— Chưa có thiết bị —</option>
                        )}
                        {devices.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.symbol} - {getDeviceDisplayName(d)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-1">
                        Chân đích
                      </label>
                      <select
                        value={effectiveToPin}
                        onChange={(e) => {
                          setWireFormError('');
                          setWireForm((p) => ({
                            ...p,
                            toDeviceId: effectiveToDeviceId,
                            toPin: e.target.value,
                          }));
                        }}
                        disabled={!selectedToDevice}
                        className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {(selectedToDevice?.pins || []).map((pin) => {
                          const cnt =
                            pinWireCountMap.get(
                              `${selectedToDevice.id}::${pin}`
                            ) || 0;
                          return (
                            <option key={pin} value={pin}>
                              {pin} {cnt > 0 ? `• ${cnt} dây` : '• trống'}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Cảnh báo quá tải đầu cos tức thì khi chọn chân */}
                {(projectedFromCount >= 3 || projectedToCount >= 3) && (
                  <div className="rounded-lg bg-amber-500/15 border border-amber-500/45 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>
                      <strong>Cảnh báo đầu cos:</strong>{' '}
                      {projectedFromCount >= 3 && selectedFromDevice
                        ? `Chân ${selectedFromDevice.symbol} [${effectiveFromPin}] sẽ có ${projectedFromCount} dây`
                        : ''}
                      {projectedFromCount >= 3 && projectedToCount >= 3
                        ? ' và '
                        : ''}
                      {projectedToCount >= 3 && selectedToDevice
                        ? `Chân ${selectedToDevice.symbol} [${effectiveToPin}] sẽ có ${projectedToCount} dây`
                        : ''}{' '}
                      — Chân có ≥3 dây, nên tách qua cầu đấu Domino!
                    </span>
                  </div>
                )}

                {/* Ghi chú + Nút thêm dây */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={wireForm.note}
                      onChange={(e) => {
                        setWireFormError('');
                        setWireForm((p) => ({ ...p, note: e.target.value }));
                      }}
                      placeholder="Ghi chú / Ý nghĩa mạch (VD: Quá tải bơm 1 ngắt điều khiển)..."
                      className="flex-1 min-h-[42px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-sm font-semibold text-white transition-all shrink-0 cursor-pointer"
                    >
                      {editingWireId ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Lưu sợi dây</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
                          <span>Thêm dây nối</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Thông báo lỗi màu đỏ rõ ràng ngay dưới nút bấm (không bao giờ nuốt lỗi im lặng) */}
                  {wireFormError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-red-500/15 border border-red-500/45 px-3 py-2 text-xs sm:text-sm font-medium text-red-300 flex items-center gap-2"
                    >
                      <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                      <span>{wireFormError}</span>
                    </div>
                  )}

                  {/* Xác nhận xanh ngắn gọn ngay dưới nút bấm khi thêm/sửa thành công */}
                  {wireFormSuccess && !wireFormError && (
                    <div
                      role="status"
                      className="rounded-lg bg-emerald-500/15 border border-emerald-500/45 px-3 py-2 text-xs sm:text-sm font-medium text-emerald-300 flex items-center gap-2"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>{wireFormSuccess}</span>
                    </div>
                  )}
                </div>
              </form>

              {/* Danh sách dây nối hiện có (với Sửa / Nhân bản / Lên-Xuống / Xóa ở cả Bảng và Thẻ) */}
              <div className="border-t border-slate-700/80">
                {wires.length === 0 ? (
                  <div className="p-6 text-center text-xs sm:text-sm text-slate-400">
                    Chưa có sợi dây nào được khai báo. Hãy chọn thiết bị TỪ → ĐẾN ở trên để bắt đầu.
                  </div>
                ) : (
                  <>
                    {/* Chế độ Dạng Bảng (Table) */}
                    <div
                      className={
                        viewMode === 'table'
                          ? 'overflow-x-auto'
                          : 'hidden print:block overflow-x-auto'
                      }
                    >
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-slate-900/70 border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                            <th className="py-2.5 px-3 font-semibold">#</th>
                            <th className="py-2.5 px-3 font-semibold">Ống lồng</th>
                            <th className="py-2.5 px-3 font-semibold">Màu &amp; Tiết diện</th>
                            <th className="py-2.5 px-3 font-semibold">TỪ (Nguồn)</th>
                            <th className="py-2.5 px-3 font-semibold">ĐẾN (Đích)</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Dài</th>
                            <th className="py-2.5 px-3 font-semibold">Ghi chú mạch</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700/60">
                          {wires.map((w, idx) => {
                            const fromDev = deviceMap.get(w.fromDeviceId);
                            const toDev = deviceMap.get(w.toDeviceId);
                            const fromCnt =
                              pinWireCountMap.get(`${w.fromDeviceId}::${w.fromPin}`) || 0;
                            const toCnt =
                              pinWireCountMap.get(`${w.toDeviceId}::${w.toPin}`) || 0;
                            const isEditingRow = editingWireId === w.id;

                            return (
                              <tr
                                key={w.id}
                                className={`transition-colors ${
                                  isEditingRow
                                    ? 'bg-emerald-500/10'
                                    : 'hover:bg-slate-900/40'
                                }`}
                              >
                                <td className="py-2.5 px-3 font-mono text-slate-400">
                                  {idx + 1}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="inline-block rounded bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono font-bold text-emerald-400">
                                    {w.ferrule}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  {renderWireBadge(w.wireTypeId)}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span className="font-mono font-bold text-slate-100">
                                    {fromDev?.symbol || '???'}
                                  </span>{' '}
                                  <span className="font-mono text-emerald-300">
                                    [{w.fromPin}]
                                  </span>
                                  {fromCnt >= 3 && (
                                    <span
                                      title="Chân có ≥3 dây — nên tách qua cầu đấu Domino"
                                      className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-semibold text-amber-300"
                                    >
                                      ≥3 dây
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span className="font-mono font-bold text-slate-100">
                                    {toDev?.symbol || '???'}
                                  </span>{' '}
                                  <span className="font-mono text-sky-300">
                                    [{w.toPin}]
                                  </span>
                                  {toCnt >= 3 && (
                                    <span
                                      title="Chân có ≥3 dây — nên tách qua cầu đấu Domino"
                                      className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-semibold text-amber-300"
                                    >
                                      ≥3 dây
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                                  {Number(w.lengthM || 0).toFixed(1)} m
                                </td>
                                <td className="py-2.5 px-3 text-slate-300 min-w-[180px]">
                                  {w.note || '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveWire(w.id, -1)}
                                      title="Đưa lên trên"
                                      aria-label="Đưa dây lên"
                                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === wires.length - 1}
                                      onClick={() => handleMoveWire(w.id, 1)}
                                      title="Đưa xuống dưới"
                                      aria-label="Đưa dây xuống"
                                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicateWire(w)}
                                      title="Nhân bản nhanh (tiện đấu dây nguội N liên tiếp)"
                                      aria-label="Nhân bản dây"
                                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-400 hover:bg-slate-700 cursor-pointer"
                                    >
                                      <Copy className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleEditWire(w)}
                                      title="Sửa sợi dây"
                                      aria-label="Sửa dây"
                                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-sky-400 hover:bg-slate-700 cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteWire(w.id)}
                                      title="Xóa sợi dây"
                                      aria-label="Xóa dây"
                                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-red-400 hover:bg-red-500/20 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Chế độ Dạng Thẻ (Card Grid — luôn ẩn khi in A4) */}
                    {viewMode === 'grid' && (
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 print:hidden">
                        {wires.map((w, idx) => {
                          const fromDev = deviceMap.get(w.fromDeviceId);
                          const toDev = deviceMap.get(w.toDeviceId);
                          const fromCnt =
                            pinWireCountMap.get(`${w.fromDeviceId}::${w.fromPin}`) || 0;
                          const toCnt =
                            pinWireCountMap.get(`${w.toDeviceId}::${w.toPin}`) || 0;
                          const isEditingRow = editingWireId === w.id;
                          const hasOverload = fromCnt >= 3 || toCnt >= 3;

                          return (
                            <article
                              key={w.id}
                              className={`rounded-xl bg-slate-900/70 border p-3.5 flex flex-col justify-between gap-3 min-w-0 transition-colors ${
                                isEditingRow
                                  ? 'border-emerald-500/70 bg-emerald-500/10'
                                  : hasOverload
                                    ? 'border-amber-500/50'
                                    : 'border-slate-700/80'
                              }`}
                            >
                              <div className="space-y-2.5 min-w-0">
                                {/* Hàng đầu: STT + Mã ống lồng + Màu dây + Chiều dài */}
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <span className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400 shrink-0">
                                      {w.ferrule}
                                    </span>
                                    <div className="min-w-0 truncate">
                                      {renderWireBadge(w.wireTypeId, true)}
                                    </div>
                                  </div>
                                  <span className="font-mono text-xs font-semibold text-slate-300 tabular-nums shrink-0">
                                    {Number(w.lengthM || 0).toFixed(1)} m
                                  </span>
                                </div>

                                {/* Khối kết nối TỪ -> ĐẾN */}
                                <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 px-3 py-2 flex flex-wrap items-center gap-1.5 font-mono text-xs sm:text-sm">
                                  <span className="font-bold text-slate-100">
                                    {fromDev?.symbol || '???'}
                                  </span>
                                  <span className="text-emerald-300">
                                    [{w.fromPin}]
                                  </span>
                                  {fromCnt >= 3 && (
                                    <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1 py-0.5 text-[10px] font-sans font-semibold text-amber-300">
                                      ≥3
                                    </span>
                                  )}
                                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                  <span className="font-bold text-slate-100">
                                    {toDev?.symbol || '???'}
                                  </span>
                                  <span className="text-sky-300">
                                    [{w.toPin}]
                                  </span>
                                  {toCnt >= 3 && (
                                    <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1 py-0.5 text-[10px] font-sans font-semibold text-amber-300">
                                      ≥3
                                    </span>
                                  )}
                                </div>

                                {/* Ghi chú mạch */}
                                <p className="text-xs text-slate-300 leading-relaxed break-words">
                                  {w.note || (
                                    <span className="text-slate-500 italic">
                                      Không có ghi chú
                                    </span>
                                  )}
                                </p>
                              </div>

                              {/* Thanh thao tác đầy đủ: Lên / Xuống / Nhân bản / Sửa / Xóa */}
                              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-slate-800">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveWire(w.id, -1)}
                                    title="Đưa lên trên"
                                    aria-label="Đưa dây lên"
                                    className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === wires.length - 1}
                                    onClick={() => handleMoveWire(w.id, 1)}
                                    title="Đưa xuống dưới"
                                    aria-label="Đưa dây xuống"
                                    className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateWire(w)}
                                    title="Nhân bản nhanh"
                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-emerald-300 cursor-pointer"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Nhân bản</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleEditWire(w)}
                                    title="Sửa sợi dây"
                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-sky-300 cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    <span>Sửa</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteWire(w.id)}
                                    title="Xóa sợi dây"
                                    aria-label="Xóa dây"
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: CHẾ ĐỘ THI CÔNG HIỆN TRƯỜNG & CHECKLIST TEST NGUỘI        */}
        {/* ================================================================ */}
        {activeTab === 'field' && (
          <div className="space-y-5">
            {/* Thanh Tiến độ tổng thể */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-100">
                    Tiến độ Đấu nối Tủ điện
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Đã đấu{' '}
                    <strong className="text-emerald-400 font-mono">
                      {progressStats.done} / {progressStats.total}
                    </strong>{' '}
                    sợi •{' '}
                    <strong className="text-emerald-400 font-mono">
                      {progressStats.pct}%
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPinoutModalOpen(true)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-xs font-medium text-sky-300 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Tra sơ đồ chân</span>
                  </button>
                  {wires.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMarkAllWires(true)}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/60 text-xs text-emerald-300 cursor-pointer"
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                        <span>Tick tất cả</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkAllWires(false)}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs text-slate-300 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Bỏ tick</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="h-3 w-full rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressStats.pct}%` }}
                />
              </div>

              {/* Bộ lọc hiện trường */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-1">
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    <Filter className="inline h-3 w-3 mr-1" />
                    Lọc theo Thiết bị (xem mọi dây cắm vào)
                  </label>
                  <select
                    value={fieldDeviceFilter}
                    onChange={(e) => setFieldDeviceFilter(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="all">Tất cả thiết bị ({wires.length} sợi)</option>
                    {devices.map((d) => {
                      const cnt = wires.filter(
                        (w) => w.fromDeviceId === d.id || w.toDeviceId === d.id
                      ).length;
                      return (
                        <option key={d.id} value={d.id}>
                          {d.symbol} - {getDeviceDisplayName(d)} ({cnt} sợi)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Trạng thái đấu nối
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900 p-1 border border-slate-700">
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'pending', label: 'Chưa đấu' },
                      { id: 'done', label: 'Đã đấu' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFieldStatusFilter(opt.id)}
                        className={`min-h-[32px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          fieldStatusFilter === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Tìm mã ống lồng / chân / ghi chú
                  </label>
                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={fieldSearch}
                      onChange={(e) => setFieldSearch(e.target.value)}
                      placeholder="VD: #05, N, OL1, Phao..."
                      className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-slate-700 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Danh sách Thi công: Chế độ Thẻ (Card Grid) vs Chế độ Bảng (Table) */}
            {filteredFieldWires.length === 0 ? (
              <div className="rounded-xl bg-slate-800 border border-slate-700/80 p-8 text-center text-sm text-slate-400">
                {wires.length === 0
                  ? 'Chưa có sợi dây nào. Hãy thêm dây ở Tab 1 hoặc nạp mạch mẫu.'
                  : 'Không có sợi dây nào khớp với bộ lọc hiện tại.'}
              </div>
            ) : (
              <>
                {/* CHẾ ĐỘ DẠNG THẺ (CARD GRID — luôn ẩn khi in A4) */}
                {viewMode === 'grid' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:hidden">
                    {filteredFieldWires.map((w) => {
                      const fromDev = deviceMap.get(w.fromDeviceId);
                      const toDev = deviceMap.get(w.toDeviceId);
                      const wireOpt = WIRE_OPTION_MAP[w.wireTypeId] || WIRE_OPTIONS[0];
                      const fromCnt =
                        pinWireCountMap.get(`${w.fromDeviceId}::${w.fromPin}`) || 0;
                      const toCnt =
                        pinWireCountMap.get(`${w.toDeviceId}::${w.toPin}`) || 0;

                      return (
                        <article
                          key={w.id}
                          className={`rounded-xl border p-3.5 sm:p-4 transition-all min-w-0 flex flex-col justify-between gap-3 ${
                            w.done
                              ? 'bg-emerald-500/10 border-emerald-500/45'
                              : 'bg-slate-800 border-slate-700/80 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {/* Nút Tick tiến độ lớn dễ bấm trên điện thoại */}
                            <button
                              type="button"
                              onClick={() => handleToggleWireDone(w.id)}
                              aria-pressed={Boolean(w.done)}
                              aria-label={
                                w.done
                                  ? `Bỏ đánh dấu đã đấu dây ${w.ferrule}`
                                  : `Đánh dấu đã đấu xong dây ${w.ferrule}`
                              }
                              className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 shrink-0 transition-all active:scale-95 cursor-pointer ${
                                w.done
                                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                                  : 'bg-slate-900 border-slate-600 text-slate-400 hover:border-emerald-500/60 hover:text-emerald-300'
                              }`}
                            >
                              {w.done ? (
                                <Check className="h-6 w-6" />
                              ) : (
                                <Square className="h-5 w-5" />
                              )}
                            </button>

                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-xs font-bold text-emerald-400 shrink-0">
                                    {w.ferrule}
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 truncate">
                                    <span
                                      aria-hidden="true"
                                      className="h-3.5 w-3.5 rounded-full border border-slate-500 shrink-0"
                                      style={
                                        wireOpt.isPE
                                          ? {
                                              background:
                                                'linear-gradient(135deg, #22c55e 50%, #eab308 50%)',
                                            }
                                          : { backgroundColor: wireOpt.swatch }
                                      }
                                    />
                                    <span className="truncate">{wireOpt.label}</span>
                                  </span>
                                </div>
                                <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                                  {Number(w.lengthM || 0).toFixed(1)}m
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleWireDone(w.id)}
                                className="w-full text-left rounded-lg bg-slate-900/70 border border-slate-700/70 px-2.5 py-2 flex flex-wrap items-center gap-1.5 font-mono text-sm cursor-pointer"
                              >
                                <span className="font-bold text-slate-100">
                                  {fromDev?.symbol || '???'}
                                </span>
                                <span className="text-emerald-300">
                                  [{w.fromPin}]
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span className="font-bold text-slate-100">
                                  {toDev?.symbol || '???'}
                                </span>
                                <span className="text-sky-300">
                                  [{w.toPin}]
                                </span>
                              </button>

                              {w.note && (
                                <p
                                  className={`text-xs leading-snug break-words ${
                                    w.done
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-300'
                                  }`}
                                >
                                  {w.note}
                                </p>
                              )}

                              {(fromCnt >= 3 || toCnt >= 3) && (
                                <div className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[11px] text-amber-300">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  <span>Chân có ≥3 dây — nên tách qua Domino</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-700/60">
                            <span
                              className={`text-xs font-semibold ${
                                w.done ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {w.done ? '✓ Đã đấu xong' : 'Chưa đấu nối'}
                            </span>

                            <button
                              type="button"
                              onClick={() => setPinoutModalOpen(true)}
                              className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-xs font-medium text-sky-300 cursor-pointer"
                            >
                              <BookOpen className="h-3.5 w-3.5 shrink-0" />
                              <span>Xem sơ đồ chân</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* CHẾ ĐỘ DẠNG BẢNG (TECHNICAL TABLE) */}
                <div
                  className={
                    viewMode === 'table'
                      ? 'rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden'
                      : 'hidden print:block rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden'
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-900/70 border-b border-slate-700 text-xs uppercase tracking-wider text-slate-400">
                          <th className="py-3 px-3 font-semibold text-center w-14">
                            Đấu
                          </th>
                          <th className="py-3 px-3 font-semibold">Ống lồng</th>
                          <th className="py-3 px-3 font-semibold">Màu &amp; Tiết diện</th>
                          <th className="py-3 px-3 font-semibold">TỪ (Nguồn)</th>
                          <th className="py-3 px-3 font-semibold">ĐẾN (Đích)</th>
                          <th className="py-3 px-3 font-semibold text-right">Dài</th>
                          <th className="py-3 px-3 font-semibold">Ý nghĩa / Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/60">
                        {filteredFieldWires.map((w) => {
                          const fromDev = deviceMap.get(w.fromDeviceId);
                          const toDev = deviceMap.get(w.toDeviceId);
                          const fromCnt =
                            pinWireCountMap.get(`${w.fromDeviceId}::${w.fromPin}`) || 0;
                          const toCnt =
                            pinWireCountMap.get(`${w.toDeviceId}::${w.toPin}`) || 0;

                          return (
                            <tr
                              key={w.id}
                              onClick={() => handleToggleWireDone(w.id)}
                              className={`cursor-pointer transition-colors ${
                                w.done
                                  ? 'bg-emerald-500/10 hover:bg-emerald-500/15'
                                  : 'hover:bg-slate-900/40'
                              }`}
                            >
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md border ${
                                    w.done
                                      ? 'bg-emerald-600 border-emerald-500 text-white'
                                      : 'bg-slate-900 border-slate-600 text-slate-500'
                                  }`}
                                >
                                  {w.done ? (
                                    <Check className="h-4 w-4" />
                                  ) : (
                                    <Square className="h-3.5 w-3.5" />
                                  )}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <span className="inline-block rounded bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono font-bold text-emerald-400">
                                  {w.ferrule}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {renderWireBadge(w.wireTypeId)}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className="font-mono font-bold text-slate-100">
                                  {fromDev?.symbol || '???'}
                                </span>{' '}
                                <span className="font-mono text-emerald-300">
                                  [{w.fromPin}]
                                </span>
                                {fromCnt >= 3 && (
                                  <span className="ml-1.5 rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                    ≥3 dây
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className="font-mono font-bold text-slate-100">
                                  {toDev?.symbol || '???'}
                                </span>{' '}
                                <span className="font-mono text-sky-300">
                                  [{w.toPin}]
                                </span>
                                {toCnt >= 3 && (
                                  <span className="ml-1.5 rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                    ≥3 dây
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                                {Number(w.lengthM || 0).toFixed(1)} m
                              </td>
                              <td
                                className={`py-3 px-3 min-w-[180px] ${
                                  w.done
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-200'
                                }`}
                              >
                                {w.note || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Khung Checklist Test nguội trước khi đóng điện động lực */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-slate-900/70 border-b border-slate-700/80">
                <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-emerald-400" />
                  <span>Checklist Test nguội (Trước khi đóng điện động lực)</span>
                </h3>
                <span className="font-mono text-xs text-emerald-400">
                  {progressStats.chkDone}/{progressStats.chkTotal} đạt
                </span>
              </div>
              <div className="p-3 sm:p-4 space-y-2">
                {checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleToggleChecklist(item.id)}
                    className={`w-full flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                      item.checked
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-900/50 border-slate-700/70 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border shrink-0 ${
                        item.checked
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-slate-900 border-slate-600 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className={item.checked ? 'line-through opacity-85' : ''}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: TỔNG HỢP DANH SÁCH VẬT TƯ THI CÔNG & ĐẨY SANG BOM DỰ ÁN  */}
        {/* ================================================================ */}
        {activeTab === 'materials' && (
          <div className="space-y-5">
            {/* Thanh nút hành động CSV & Đẩy sang BOM */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  Tổng hợp Vật tư Thi công Tủ điện
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tự động cộng dồn thiết bị cùng Model, tổng chiều dài dây điện (+15% dự phòng cắt uốn) và vật tư phụ đầu cos / ống lồng.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportMaterialsCsv}
                  disabled={bomPushPreviewItems.length === 0}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/60 disabled:opacity-40 text-xs sm:text-sm font-semibold text-emerald-300 cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Xuất file CSV (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPushBomModalOpen(true)}
                  disabled={bomPushPreviewItems.length === 0}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs sm:text-sm font-semibold text-white cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>Đẩy sang BOM Dự án</span>
                </button>
              </div>
            </section>

            {/* Nhóm 1: Thiết bị đóng cắt & điều khiển */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="px-4 sm:px-5 py-3 bg-slate-900/70 border-b border-slate-700/80 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-emerald-400">
                  Nhóm 1 — Thiết bị đóng cắt &amp; điều khiển
                </h3>
                <span className="font-mono text-xs text-slate-400 shrink-0">
                  {materialsSummary.deviceGroups.length} chủng loại ({devices.length} cái)
                </span>
              </div>
              {materialsSummary.deviceGroups.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Chưa có thiết bị nào trong tủ.
                </div>
              ) : (
                <>
                  <div
                    className={
                      viewMode === 'table'
                        ? 'overflow-x-auto'
                        : 'hidden print:block overflow-x-auto'
                    }
                  >
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-900/50 border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-4 font-semibold">STT</th>
                          <th className="py-2.5 px-4 font-semibold">Chủng loại thiết bị</th>
                          <th className="py-2.5 px-4 font-semibold">Quy cách / Model</th>
                          <th className="py-2.5 px-4 font-semibold">Ký hiệu trên tủ</th>
                          <th className="py-2.5 px-4 font-semibold text-center">ĐVT</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Số lượng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/60">
                        {materialsSummary.deviceGroups.map((g, idx) => (
                          <tr key={g.key} className="hover:bg-slate-900/40">
                            <td className="py-2.5 px-4 font-mono text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-100">
                              {g.typeLabel}
                            </td>
                            <td className="py-2.5 px-4 text-slate-300">{g.model}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-emerald-300">
                              {g.symbols.join(', ')}
                            </td>
                            <td className="py-2.5 px-4 text-center text-slate-400">
                              {g.unit}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-100 tabular-nums">
                              {g.quantity}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {viewMode === 'grid' && (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 print:hidden">
                      {materialsSummary.deviceGroups.map((g, idx) => (
                        <article
                          key={g.key}
                          className="rounded-xl bg-slate-900/70 border border-slate-700/80 p-3.5 flex flex-col justify-between gap-2.5 min-w-0"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <span className="font-mono text-[11px] text-slate-400">
                                #{idx + 1} · {g.category}
                              </span>
                              <h4 className="text-sm font-semibold text-slate-100 leading-snug break-words">
                                {g.typeLabel}
                              </h4>
                            </div>
                            <span className="shrink-0 rounded-md bg-slate-800 border border-slate-700 px-2.5 py-1 font-mono text-xs sm:text-sm font-bold text-emerald-400 tabular-nums">
                              {g.quantity} {g.unit}
                            </span>
                          </div>
                          <div className="space-y-1 text-xs">
                            <div className="text-slate-300 break-words">
                              <span className="text-slate-400">Model: </span>
                              {g.model}
                            </div>
                            <div className="font-mono text-[11px] text-emerald-300 break-words">
                              <span className="font-sans text-slate-400">
                                Ký hiệu:{' '}
                              </span>
                              {g.symbols.join(', ')}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Nhóm 2: Dây điện đấu nối (+15% dự phòng) */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="px-4 sm:px-5 py-3 bg-slate-900/70 border-b border-slate-700/80 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-sky-400">
                  Nhóm 2 — Dây điện đấu nối (+15% dự phòng cắt uốn)
                </h3>
                <span className="font-mono text-xs text-slate-400 shrink-0">
                  Tổng mua: {materialsSummary.totalBuyWireM} m
                </span>
              </div>
              {materialsSummary.wireGroups.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Chưa có sợi dây đấu nối nào.
                </div>
              ) : (
                <>
                  <div
                    className={
                      viewMode === 'table'
                        ? 'overflow-x-auto'
                        : 'hidden print:block overflow-x-auto'
                    }
                  >
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-900/50 border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-4 font-semibold">Màu dây &amp; Tiết diện</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Số sợi</th>
                          <th className="py-2.5 px-4 font-semibold text-right">
                            Chiều dài thực tế (m)
                          </th>
                          <th className="py-2.5 px-4 font-semibold text-right">
                            Tổng cần mua (+15%)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/60">
                        {materialsSummary.wireGroups.map((w) => (
                          <tr key={w.id} className="hover:bg-slate-900/40">
                            <td className="py-2.5 px-4">
                              {renderWireBadge(w.id)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                              {w.wireCount}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                              {w.netLengthM.toFixed(1)} m
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400 tabular-nums">
                              {w.buyLengthM} m
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-900/60 font-semibold">
                          <td className="py-2.5 px-4 text-slate-200">
                            TỔNG CỘNG DÂY ĐIỆN
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                            {wires.length} sợi
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                            {materialsSummary.totalNetWireM.toFixed(1)} m
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400 tabular-nums">
                            {materialsSummary.totalBuyWireM} m
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {viewMode === 'grid' && (
                    <div className="p-4 space-y-3 print:hidden">
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {materialsSummary.wireGroups.map((w) => (
                          <article
                            key={w.id}
                            className="rounded-xl bg-slate-900/70 border border-slate-700/80 p-3.5 space-y-2.5 min-w-0"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 truncate">
                                {renderWireBadge(w.id, true)}
                              </div>
                              <span className="shrink-0 rounded-md bg-slate-800 border border-slate-700 px-2.5 py-1 font-mono text-xs sm:text-sm font-bold text-emerald-400 tabular-nums">
                                {w.buyLengthM} m
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-800 text-xs">
                              <div>
                                <span className="text-slate-400 block text-[11px]">
                                  Số lượng đoạn
                                </span>
                                <span className="font-mono font-semibold text-slate-200 tabular-nums">
                                  {w.wireCount} sợi
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="text-slate-400 block text-[11px]">
                                  Dài thực tế
                                </span>
                                <span className="font-mono font-semibold text-slate-200 tabular-nums">
                                  {w.netLengthM.toFixed(1)} m
                                </span>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>

                      <div className="rounded-lg bg-slate-900/80 border border-slate-700/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-slate-200">
                          TỔNG CỘNG DÂY ĐIỆN ({wires.length} sợi · thực tế{' '}
                          {materialsSummary.totalNetWireM.toFixed(1)} m)
                        </span>
                        <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                          Cần mua: {materialsSummary.totalBuyWireM} m
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Nhóm 3: Vật tư phụ tự động ước tính */}
            <section className="rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden">
              <div className="px-4 sm:px-5 py-3 bg-slate-900/70 border-b border-slate-700/80">
                <h3 className="text-sm font-bold text-amber-400">
                  Nhóm 3 — Vật tư phụ đấu nối (Tự động ước tính)
                </h3>
              </div>
              <div
                className={
                  viewMode === 'table'
                    ? 'overflow-x-auto'
                    : 'hidden print:block overflow-x-auto'
                }
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-900/50 border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-4 font-semibold">Vật tư phụ</th>
                      <th className="py-2.5 px-4 font-semibold">Cơ sở ước tính</th>
                      <th className="py-2.5 px-4 font-semibold text-right">
                        Số lượng dự toán
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {materialsSummary.accessories.map((acc) => (
                      <tr key={acc.id} className="hover:bg-slate-900/40">
                        <td className="py-2.5 px-4 font-semibold text-slate-100">
                          {acc.name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-400">{acc.specs}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                          {acc.rawCountText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {viewMode === 'grid' && (
                <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
                  {materialsSummary.accessories.map((acc) => (
                    <article
                      key={acc.id}
                      className="rounded-xl bg-slate-900/70 border border-slate-700/80 p-3.5 flex flex-col justify-between gap-2.5 min-w-0"
                    >
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-100 leading-snug break-words">
                          {acc.name}
                        </h4>
                        <p className="text-xs text-slate-400 leading-relaxed break-words">
                          {acc.specs}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">Dự toán:</span>
                        <span className="font-mono font-bold text-emerald-400 tabular-nums">
                          {acc.rawCountText}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* BÁO CÁO IN A4 CHUYÊN NGHIỆP (CHỈ HIỂN THỊ KHI IN - hidden print:block)*/}
      {/* Layout.jsx đã tự bọc PrintHeader ở trên & PrintSignatureFooter ở dưới */}
      {/* ==================================================================== */}
      <div className="hidden print:block space-y-5 text-black bg-white">
        <div className="border-b border-gray-400 pb-2">
          <h2 className="text-base font-bold uppercase text-black">
            HỒ SƠ THI CÔNG ĐẤU NỐI TỦ ĐIỆN: {panelName}
          </h2>
          <p className="text-[11px] text-gray-800 mt-0.5">
            Tổng số thiết bị: {devices.length} linh kiện · Tổng số dây đấu nối:{' '}
            {wires.length} sợi ({materialsSummary.totalNetWireM.toFixed(1)} m thực tế /{' '}
            {materialsSummary.totalBuyWireM} m dự toán +15%)
          </p>
        </div>

        {/* PHẦN I: DANH MỤC THIẾT BỊ TỦ ĐIỆN */}
        <section className="space-y-1.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-black">
            PHẦN I. DANH MỤC THIẾT BỊ TRONG TỦ ĐIỆN
          </h3>
          <table className="w-full border-collapse border border-gray-400 text-[11px] text-black">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center w-8">
                  STT
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left w-16">
                  Ký hiệu
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Chủng loại &amp; Tên mô tả
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Model / Quy cách
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Danh sách chân (Pinout)
                </th>
              </tr>
            </thead>
            <tbody>
              {devices.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="border border-gray-400 px-2 py-2 text-center text-gray-600"
                  >
                    Chưa khai báo thiết bị.
                  </td>
                </tr>
              ) : (
                devices.map((d, idx) => {
                  const subInfo = getDeviceSubtitleInfo(d);
                  return (
                    <tr key={d.id}>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-mono font-bold">
                        {d.symbol}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                        <div className="font-semibold">{subInfo.displayName}</div>
                        {subInfo.tableSubLabel && (
                          <div className="text-[10px] text-gray-700">
                            {subInfo.tableSubLabel}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                        {d.model || '—'}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-mono text-[10px]">
                        {(d.pins || []).join(', ')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* PHẦN II: BẢNG KÊ ĐẤU DÂY FROM – TO (CÓ Ô VUÔNG TICK BÚT BI) */}
        <section className="space-y-1.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-black">
            PHẦN II. BẢNG KÊ ĐẤU DÂY CHI TIẾT (FROM – TO)
          </h3>
          <table className="w-full border-collapse border border-gray-400 text-[11px] text-black">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center w-8">
                  STT
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center w-14">
                  Ống lồng
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Màu &amp; Tiết diện
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  TỪ (TB / Chân)
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  ĐẾN (TB / Chân)
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right w-12">
                  Dài (m)
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Ghi chú / Ý nghĩa mạch
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center w-10">
                  Tick
                </th>
              </tr>
            </thead>
            <tbody>
              {wires.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-gray-400 px-2 py-2 text-center text-gray-600"
                  >
                    Chưa khai báo dây đấu nối.
                  </td>
                </tr>
              ) : (
                wires.map((w, idx) => {
                  const fromDev = deviceMap.get(w.fromDeviceId);
                  const toDev = deviceMap.get(w.toDeviceId);
                  const opt = WIRE_OPTION_MAP[w.wireTypeId] || WIRE_OPTIONS[0];
                  return (
                    <tr key={w.id}>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center font-mono font-bold">
                        {w.ferrule}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                        {opt.label}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-mono">
                        <strong>{fromDev?.symbol || '???'}</strong> [{w.fromPin}]
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-mono">
                        <strong>{toDev?.symbol || '???'}</strong> [{w.toPin}]
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right font-mono">
                        {Number(w.lengthM || 0).toFixed(1)}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                        {w.note || '—'}
                      </td>
                      <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center font-mono">
                        <span className="inline-block h-3.5 w-3.5 border border-black align-middle" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* PHẦN III: BẢNG TỔNG HỢP VẬT TƯ THI CÔNG */}
        <section className="space-y-1.5 print:break-inside-avoid">
          <h3 className="text-xs font-bold uppercase tracking-wide text-black">
            PHẦN III. BẢNG TỔNG HỢP VẬT TƯ THI CÔNG TỦ ĐIỆN
          </h3>
          <table className="w-full border-collapse border border-gray-400 text-[11px] text-black">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Hạng mục vật tư
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-left">
                  Quy cách / Model / Ghi chú
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center w-16">
                  ĐVT
                </th>
                <th className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right w-16">
                  Số lượng
                </th>
              </tr>
            </thead>
            <tbody>
              {materialsSummary.deviceGroups.map((g) => (
                <tr key={g.key}>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-semibold">
                    {g.typeLabel}
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                    {g.model && g.model !== '—'
                      ? `${g.model} (${g.symbols.join(', ')})`
                      : `Ký hiệu: ${g.symbols.join(', ')}`}
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center">
                    {g.unit}
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right font-mono font-bold">
                    {g.quantity}
                  </td>
                </tr>
              ))}
              {materialsSummary.wireGroups.map((w) => (
                <tr key={w.id}>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-semibold">
                    Dây điện màu {w.color} ({w.section})
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                    {w.wireCount} sợi · thực tế {w.netLengthM.toFixed(1)} m (+15% dự phòng)
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center">
                    Mét
                  </td>
                  <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right font-mono font-bold">
                    {w.buyLengthM}
                  </td>
                </tr>
              ))}
              {materialsSummary.accessories
                .filter((a) => a.quantity > 0)
                .map((acc) => (
                  <tr key={acc.id}>
                    <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 font-semibold">
                      {acc.name}
                    </td>
                    <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1">
                      {acc.specs}
                    </td>
                    <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-center">
                      {acc.unit}
                    </td>
                    <td className="border border-gray-400 print:min-w-0 print:whitespace-normal print:px-1.5 print:py-1 text-right font-mono font-bold">
                      {acc.quantity}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>

        {/* PHẦN IV: CHECKLIST TEST NGUỘI */}
        <section className="space-y-1.5 print:break-inside-avoid">
          <h3 className="text-xs font-bold uppercase tracking-wide text-black">
            PHẦN IV. CHECKLIST KIỂM TRA NGUỘI TRƯỚC KHI ĐÓNG ĐIỆN ĐỘNG LỰC
          </h3>
          <div className="border border-gray-400 p-2.5 space-y-1.5 text-[11px]">
            {checklist.map((c, idx) => (
              <div key={c.id} className="flex items-start gap-2">
                <span className="inline-block h-3.5 w-3.5 border border-black text-center leading-[12px] font-bold mt-0.5 shrink-0">
                  {c.checked ? '✓' : ''}
                </span>
                <span>
                  {idx + 1}. {c.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ==================================================================== */}
      {/* MODALS (Add/Edit Device, Pinout Reference, Preset, Delete, Push BOM) */}
      {/* ==================================================================== */}

      {/* 1. Modal Thêm / Sửa Thiết bị */}
      {deviceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDeviceModalOpen(false)}
          className="no-print print:hidden fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800 shrink-0">
              <h3 className="text-base font-bold text-slate-100">
                {editingDeviceId ? 'Chỉnh sửa Thiết bị Tủ điện' : 'Thêm Thiết bị vào Tủ'}
              </h3>
              <button
                type="button"
                onClick={() => setDeviceModalOpen(false)}
                aria-label="Đóng"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDevice}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3.5"
            >
              {deviceFormError && (
                <div className="rounded-lg bg-red-500/15 border border-red-500/40 px-3 py-2 text-xs text-red-300">
                  {deviceFormError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Loại linh kiện (Thư viện chuẩn 15 loại)
                </label>
                <select
                  value={deviceForm.type}
                  onChange={(e) => handleDeviceTypeChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {COMPONENT_LIBRARY.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Ký hiệu <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={deviceForm.symbol}
                    onChange={(e) =>
                      setDeviceForm((p) => ({ ...p, symbol: e.target.value }))
                    }
                    placeholder={
                      deviceForm.type === 'custom'
                        ? 'PH1, PLC1, PS1...'
                        : 'K1, OL1, R1...'
                    }
                    className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 font-mono text-sm font-bold text-emerald-400 uppercase focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {deviceForm.type === 'custom'
                      ? 'Tên thiết bị riêng'
                      : 'Tên mô tả chức năng'}
                  </label>
                  <input
                    type="text"
                    value={deviceForm.name}
                    onChange={(e) =>
                      setDeviceForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder={
                      deviceForm.type === 'custom'
                        ? 'VD: Bộ điều khiển pH, PLC Logo!, Cảm biến mức siêu âm...'
                        : 'VD: Bơm nước thải 1'
                    }
                    className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {deviceForm.type === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Loại / Nhóm thiết bị (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={deviceForm.customTypeLabel}
                    onChange={(e) =>
                      setDeviceForm((p) => ({
                        ...p,
                        customTypeLabel: e.target.value,
                      }))
                    }
                    placeholder="VD: Thiết bị đo online, Nguồn 24VDC, PLC / Điều khiển..."
                    className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Quy cách / Model
                  </label>
                  <input
                    type="text"
                    value={deviceForm.model}
                    onChange={(e) =>
                      setDeviceForm((p) => ({ ...p, model: e.target.value }))
                    }
                    placeholder={
                      deviceForm.type === 'custom'
                        ? 'VD: Hanna BL981411, Siemens LOGO! 24RCE, MeanWell NDR-120-24...'
                        : 'VD: LS MC-18b, Omron MY4N-J 220VAC'
                    }
                    className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Đơn vị tính
                  </label>
                  <input
                    type="text"
                    value={deviceForm.unit}
                    onChange={(e) =>
                      setDeviceForm((p) => ({ ...p, unit: e.target.value }))
                    }
                    placeholder="Cái / Bộ / Thanh"
                    className="w-full min-h-[42px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Danh sách chân (cách nhau bằng dấu phẩy){' '}
                  <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={3}
                  value={deviceForm.pinsText}
                  onChange={(e) =>
                    setDeviceForm((p) => ({ ...p, pinsText: e.target.value }))
                  }
                  placeholder="A1, A2, 13 (NO), 14 (NO), 21 (NC), 22 (NC)"
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {parsePinsString(deviceForm.pinsText).map((p) => (
                    <span
                      key={p}
                      className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 font-mono text-[11px] text-sky-300"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setDeviceModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-300 hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
                >
                  {editingDeviceId ? 'Lưu thay đổi' : 'Thêm thiết bị'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal Tra cứu Sơ đồ chân (Pinout Reference) */}
      {pinoutModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPinoutModalOpen(false)}
          className="no-print print:hidden fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[85dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-sky-400" />
                  <span>Tra cứu Sơ đồ chân Thiết bị (Pinout Reference)</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Quy ước chân tiêu chuẩn của các linh kiện điều khiển trong tủ điện công nghiệp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPinoutModalOpen(false)}
                aria-label="Đóng"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
              {COMPONENT_LIBRARY.filter((c) => c.type !== 'custom').map((item) => (
                <div
                  key={item.type}
                  className="rounded-xl bg-slate-800/80 border border-slate-700/80 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-100">
                      {item.label}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {item.defaultModel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{item.pinNote}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.pins.map((pin) => (
                      <span
                        key={pin}
                        className="rounded bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono text-xs text-emerald-300"
                      >
                        {pin}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal Chọn chế độ nạp Mạch mẫu (Thay thế / Thêm nối tiếp) */}
      {presetPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPresetPrompt(null)}
          className="no-print print:hidden fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[85dvh] bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl p-5 text-slate-100 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  Nạp mạch mẫu vào tủ điện
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {presetPrompt.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPresetPrompt(null)}
                className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Tủ hiện tại đang có <strong>{devices.length} thiết bị</strong> và{' '}
              <strong>{wires.length} sợi dây</strong>. Bạn muốn nạp mạch mẫu theo cách nào?
            </p>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => applyPreset(presetPrompt.key, 'append')}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
              >
                Thêm nối tiếp vào tủ hiện tại (tự tăng ký hiệu trùng)
              </button>
              <button
                type="button"
                onClick={() => applyPreset(presetPrompt.key, 'replace')}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-sm font-semibold text-amber-200 cursor-pointer"
              >
                Thay thế toàn bộ dữ liệu tủ hiện tại
              </button>
              <button
                type="button"
                onClick={() => setPresetPrompt(null)}
                className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal Xác nhận Xóa thiết bị đang có dây nối */}
      {deleteDeviceConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteDeviceConfirm(null)}
          className="no-print print:hidden fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[85dvh] bg-slate-900 border border-red-500/40 rounded-t-2xl sm:rounded-xl p-5 text-slate-100 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold">
                Xác nhận xóa thiết bị {deleteDeviceConfirm.device.symbol}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Thiết bị{' '}
              <strong>
                {deleteDeviceConfirm.device.symbol} ({deleteDeviceConfirm.device.name})
              </strong>{' '}
              đang có{' '}
              <strong className="text-amber-300">
                {deleteDeviceConfirm.wireCount} sợi dây nối
              </strong>
              . Nếu xóa, toàn bộ các sợi dây liên quan cũng sẽ bị dọn sạch.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDeviceConfirm(null)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmDeleteDevice}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
              >
                Xóa thiết bị &amp; {deleteDeviceConfirm.wireCount} dây
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal Xác nhận Đẩy vật tư sang BOM Dự án */}
      {pushBomModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPushBomModalOpen(false)}
          className="no-print print:hidden fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-emerald-400" />
                <span>Xác nhận Đẩy vật tư sang BOM Dự án</span>
              </h3>
              <button
                type="button"
                onClick={() => setPushBomModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-3">
              <p className="text-xs sm:text-sm text-slate-300">
                Hệ thống sẽ đồng bộ{' '}
                <strong className="text-emerald-400">
                  {bomPushPreviewItems.length} dòng vật tư
                </strong>{' '}
                vào <strong>Danh mục Mua sắm (BOM)</strong> của dự án{' '}
                <strong>{currentProject?.name || 'Dự án mặc định'}</strong> dưới
                hạng mục{' '}
                <span className="font-mono text-emerald-300">
                  &ldquo;Tủ điện điều khiển&rdquo;
                </span>
                .
              </p>

              <div className="rounded-lg bg-slate-800/80 border border-slate-700 divide-y divide-slate-700/70 max-h-60 overflow-y-auto">
                {bomPushPreviewItems.map((it) => (
                  <div
                    key={it.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">
                        {it.name}
                      </div>
                      <div className="text-slate-400 truncate">{it.specs}</div>
                    </div>
                    <span className="font-mono font-bold text-emerald-400 shrink-0">
                      {it.quantity} {it.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setPushBomModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmPushToProjectBom}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
              >
                Xác nhận đẩy vào BOM
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
