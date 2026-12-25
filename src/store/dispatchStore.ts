import { useState, useEffect } from 'react';
import { 
  Command, 
  VehicleCard, 
  PhysicalCard,
  DispatchOrder, 
  OrderTrip, 
  GateStep, 
  RelationType, 
  CommandStatus,
  CommandType,
  VehicleStatus,
  ScaleReading,
  TripTimelineStep
} from '../types';
import { 
  INITIAL_COMMANDS, 
  INITIAL_VEHICLES, 
  INITIAL_ORDERS, 
  INITIAL_TRIPS 
} from './mockData';
import { commandApi } from '../services/commandApi';
import { vehicleApi } from '../services/vehicleApi';
import { cardApi, CreateCardPayload, UpdateCardPayload } from '../services/cardApi';
import { orderApi } from '../services/orderApi';

const STORAGE_KEYS = {
  COMMANDS: 'gw_commands_v1',
  VEHICLES: 'gw_vehicles_v1',
  CARDS: 'gw_cards_v1',
  ORDERS: 'gw_orders_v1',
  TRIPS: 'gw_trips_v1',
  DARK_MODE: 'gw_dark_mode_v1',
};

function loadStorage<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function saveStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
  }
}

export function buildDefaultTimeline(trip?: Partial<OrderTrip>): TripTimelineStep[] {
  const hasWeigh1 = trip?.firstWeight !== undefined && trip.firstWeight !== null && trip.firstWeight > 0;
  const hasWeigh2 =
    (trip?.secondWeight !== undefined && trip.secondWeight !== null && trip.secondWeight > 0) ||
    (trip?.netWeight !== undefined && trip.netWeight !== null && trip.netWeight > 0);
  const isClosed = trip?.step === 'COMPLETED' || trip?.isHistoricalRound === true;
  void isClosed;

  const formatKgVal = (v: number) =>
    `${(Math.round(v * 100) / 100).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} kg`;

  const w1Label = hasWeigh1 ? formatKgVal(trip!.firstWeight!) : undefined;
  const w2Label =
    trip?.secondWeight !== undefined && trip.secondWeight !== null && trip.secondWeight > 0
      ? trip?.netWeight !== undefined && trip.netWeight > 0
        ? `${formatKgVal(trip.secondWeight)} · Hàng ${formatKgVal(trip.netWeight)}`
        : formatKgVal(trip.secondWeight)
      : hasWeigh2 && trip?.netWeight !== undefined
      ? `Hàng ${formatKgVal(trip.netWeight)}`
      : undefined;

  const labels = ['Cân bì', 'Kho', 'Cân tổng', 'Cổng (Bảo vệ)', 'Cảng'];
  const logs = trip?.warehouseScanLogs ?? [];
  const isKhoLog = (l: { checkpointCode?: string; direction?: string }) =>
    (l.checkpointCode || l.direction || 'KHO').toUpperCase() === 'KHO' ||
    l.direction === 'WAREHOUSE_IN' ||
    l.direction === 'WAREHOUSE_OUT' ||
    l.direction === 'WAREHOUSE';
  const khoLogs = logs.filter(isKhoLog);
  const lastKho = khoLogs.length > 0 ? khoLogs[khoLogs.length - 1] : undefined;
  const khoHasWrong = khoLogs.some((l) => l.rawFlag?.trim() === '0' || l.isValid === false);
  const khoLastWrong = lastKho ? lastKho.rawFlag?.trim() === '0' || lastKho.isValid === false : false;

  let khoStatus: TripTimelineStep['status'] = 'PENDING';
  let khoErrorMsg: string | undefined;
  if (lastKho) {
    if (khoLastWrong) {
      khoStatus = 'ERROR';
      khoErrorMsg = 'Lỗi: Quẹt sai kho — Đang chờ quẹt lại đúng kho';
    } else if (khoHasWrong) {
      khoStatus = 'CORRECTED';
      khoErrorMsg = 'Đã quẹt sai kho, sau đó đã quẹt lại đúng kho';
    } else {
      khoStatus = 'COMPLETED';
    }
  }

  const hasGateLog = logs.some((l) => (l.checkpointCode || l.direction || '').toUpperCase() === 'CONG_BAO_VE');
  const hasPortLog = logs.some((l) => (l.checkpointCode || l.direction || '').toUpperCase() === 'CANG');

  return [
    {
      stepCode: 'TARE_WEIGH',
      stepNumber: 1,
      label: labels[0],
      status: hasWeigh1 ? 'COMPLETED' : 'PENDING',
      timestamp: trip?.firstWeightTime,
      locationOrReaderName: hasWeigh1 ? 'Bàn cân điện tử' : undefined,
      valueText: w1Label,
      ticketNo: trip?.weighTicketNo,
      confirmedBy: trip?.scaleOperator,
    },
    {
      stepCode: 'KHO',
      stepNumber: 2,
      label: labels[1],
      status: khoStatus,
      errorMessage: khoErrorMsg,
      timestamp: lastKho?.scanTime,
      locationOrReaderName: lastKho?.warehouseName,
      ticketNo: trip?.weighTicketNo,
      isWarehouseValid: lastKho ? !khoLastWrong : null,
      hasWrongWarehouseScan: khoHasWrong,
      scanCount: khoLogs.length,
    },
    {
      stepCode: 'GROSS_WEIGH',
      stepNumber: 3,
      label: labels[2],
      status: hasWeigh2 ? 'COMPLETED' : 'PENDING',
      timestamp: trip?.secondWeightTime,
      locationOrReaderName: hasWeigh2 ? 'Bàn cân điện tử' : undefined,
      valueText: w2Label,
      ticketNo: trip?.weighTicketNo,
      confirmedBy: trip?.scaleOperator,
    },
    {
      stepCode: 'CONG_BAO_VE',
      stepNumber: 4,
      label: labels[3],
      status: hasGateLog ? 'COMPLETED' : 'PENDING',
      ticketNo: trip?.weighTicketNo,
    },
    {
      stepCode: 'CANG',
      stepNumber: 5,
      label: labels[4],
      status: hasPortLog ? 'COMPLETED' : 'PENDING',
      ticketNo: trip?.weighTicketNo,
    },
  ];
}

export function getActiveDispatchSummary(orders: DispatchOrder[], trips: OrderTrip[]) {
  const activeOrders = orders.filter((order) => {
    if (order.status !== 'ACTIVE' || !order.id) return false;
    return trips.some(
      (t) =>
        t.orderId === order.id &&
        t.step !== 'COMPLETED' &&
        t.isHistoricalRound !== true
    );
  });

  const activeOrderIds = new Set(activeOrders.map((o) => o.id));
  const activeTrips = trips.filter(
    (t) =>
      Boolean(t.orderId) &&
      activeOrderIds.has(t.orderId) &&
      t.step !== 'COMPLETED' &&
      t.isHistoricalRound !== true
  );

  const uniqueActiveVehicles = new Set(
    activeTrips
      .map((t) => String(t.vehicleId ?? '').trim() || String(t.plateNumber ?? '').trim())
      .filter(Boolean)
  );

  return {
    activeOrders,
    activeTrips,
    activeOrdersCount: activeOrders.length,
    activeTripsCount: uniqueActiveVehicles.size,
    activeVehiclesCount: uniqueActiveVehicles.size,
    totalActiveTripsCount: activeTrips.length,
  };
}

export type AppTab =
  | 'COMMANDS'
  | 'CARDS'
  | 'VEHICLES'
  | 'DISPATCH'
  | 'reports'
  | 'reports-goods'
  | 'reports-partners'
  | 'reports-commands';

export function isReportTab(tab: AppTab): boolean {
  return tab === 'reports' || tab.startsWith('reports-');
}

class DispatchStoreManager {
  private commands: Command[] = loadStorage(STORAGE_KEYS.COMMANDS, INITIAL_COMMANDS);
  private vehicles: VehicleCard[] = loadStorage(STORAGE_KEYS.VEHICLES, INITIAL_VEHICLES);
  private cards: PhysicalCard[] = loadStorage(STORAGE_KEYS.CARDS, []);
  private orders: DispatchOrder[] = loadStorage(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  private trips: OrderTrip[] = loadStorage(STORAGE_KEYS.TRIPS, INITIAL_TRIPS);
  private darkMode: boolean = loadStorage(STORAGE_KEYS.DARK_MODE, true);
  private activeTab: AppTab = 'DISPATCH';
  private searchQuery: string = '';
  private isLoadedFromBackend: boolean = false;
  
  // Hardware Scale Simulation State
  private scaleReading: ScaleReading = {
    currentWeight: 0.00,
    isStable: true,
    isZero: true,
    scaleId: 'SCALE-01',
    scaleName: 'Cân Bàn Điện Tử 80.000 kg (Làn 1)',
    unit: 'KG',
    lastUpdated: new Date().toISOString(),
  };

  private listeners: Set<() => void> = new Set();

  constructor() {
    // Synchronize HTML element dark class on init
    if (typeof window !== 'undefined') {
      if (this.darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }

    // Auto fetch initial data from backend database
    this.fetchInitialData();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  // Getters
  getState() {
    return {
      commands: this.commands,
      vehicles: this.vehicles,
      cards: this.cards,
      orders: this.orders,
      trips: this.trips,
      darkMode: this.darkMode,
      activeTab: this.activeTab,
      searchQuery: this.searchQuery,
      scaleReading: this.scaleReading,
      isLoadedFromBackend: this.isLoadedFromBackend,
    };
  }

  // UI state mutators
  setActiveTab(tab: AppTab) {
    this.activeTab = tab;
    this.notify();
  }

  setSearchQuery(q: string) {
    this.searchQuery = q;
    this.notify();
  }

  toggleDarkMode() {
    this.darkMode = !this.darkMode;
    saveStorage(STORAGE_KEYS.DARK_MODE, this.darkMode);
    if (this.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    this.notify();
  }

  // Reset to original mock data
  resetAllData() {
    this.commands = [...INITIAL_COMMANDS];
    this.vehicles = [...INITIAL_VEHICLES];
    this.orders = [...INITIAL_ORDERS];
    this.trips = [...INITIAL_TRIPS];
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    this.notify();
  }

  // -------------------------------------------------------------
  // FETCH FROM REAL DATABASE (QLKhoHang_BA)
  // -------------------------------------------------------------
  async fetchInitialData(options: { preserveProgress?: boolean } = {}) {
    try {
      const [remoteCmds, remoteVehs, remoteCards, remoteOrders] = await Promise.all([
        commandApi.getCommands().catch((err) => {
          console.warn('Lỗi tải commands từ API:', err);
          return null;
        }),
        vehicleApi.getVehicles().catch((err) => {
          console.warn('Lỗi tải vehicles từ API:', err);
          return null;
        }),
        cardApi.getCards().catch((err) => {
          console.warn('Lỗi tải cards từ API:', err);
          return null;
        }),
        orderApi.getOrders().catch((err) => {
          console.warn('Lỗi tải orders từ API:', err);
          return null;
        }),
      ]);

      if (remoteCmds !== null) {
        this.commands = remoteCmds;
        saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
      }

      if (remoteVehs !== null) {
        this.vehicles = remoteVehs;
        saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
      }

      if (remoteCards !== null) {
        this.cards = remoteCards;
        saveStorage(STORAGE_KEYS.CARDS, this.cards);
      }

      // Áp dụng khi fetch THÀNH CÔNG (kể cả danh sách RỖNG) để phản ánh ngay việc thêm/xóa
      // dòng dbo.Order trực tiếp trong SQL Server mà không cần F5.
      if (remoteOrders) {
        // Group orders by commandId
        const orderMap = new Map<number, typeof remoteOrders>();
        for (const o of remoteOrders) {
          const cmdId = o.commandId;
          if (!orderMap.has(cmdId)) {
            orderMap.set(cmdId, []);
          }
          orderMap.get(cmdId)!.push(o);
        }

        const newOrders: DispatchOrder[] = [];
        const newTrips: OrderTrip[] = [];

        // Bản đồ dữ liệu hiện có để GIỮ NGUYÊN tiến trình khi polling ngầm (silent refresh)
        const existingTripsById = new Map(this.trips.map((t) => [t.id, t]));
        const existingOrdersById = new Map(this.orders.map((o) => [o.id, o]));

        // LỊCH SỬ THEO LƯỢT:
        //   Chỉ lấy Id dòng dbo.Order LỚN NHẤT của mỗi cặp (CommandId, CardId) làm lượt mới nhất
        //   của cặp đó, và tôn trọng cờ `isHistoricalRound` từ Backend để 1 xe có thể đồng thời phục
        //   vụ nhiều lệnh đang chạy (N-1 / N-N) mà vẫn giữ nguyên chốt chặn các lệnh cũ đã xong.
        const latestRowIdByPair = new Map<string, number>();
        for (const o of remoteOrders) {
          const pairKey = `${o.commandId}::${o.idCard}`;
          const prev = latestRowIdByPair.get(pairKey);
          if (prev === undefined || o.id > prev) latestRowIdByPair.set(pairKey, o.id);
        }

        orderMap.forEach((group, cmdId) => {
          const matchedCmd = this.commands.find((c) => c.id === cmdId.toString());
          const orderId = `dsp-cmd-${cmdId}`;
          const orderCode = `DSP-${matchedCmd?.code || cmdId}`;
          // Loại bỏ trùng: mỗi xe chỉ xuất hiện MỘT lần trong nhóm lệnh
          const vehicleIds = [...new Set(group.map((g) => g.idCard.toString()))];

          let relationType: RelationType = '1-1';
          if (vehicleIds.length > 1) relationType = '1-N';

          const existingOrder = options.preserveProgress ? existingOrdersById.get(orderId) : undefined;

          // ĐỒNG BỘ 2 CHIỀU (chiều DB ➔ Web): trạng thái lệnh điều phối lấy TRỰC TIẾP từ
          // dbo.command.Status do Backend trả về:
          //   Status = 2 (Hoàn thành)       → 'Đã hoàn thành' (không treo ở "Đang điều phối")
          //   Status = 1 (Đang chạy)/khác   → 'Đang điều phối'
          const cmdStatusCode = group[0]?.commandStatus;
          const isCompleted =
            cmdStatusCode === 2 ||
            group[0]?.commandStatusText === 'Hoàn thành' ||
            matchedCmd?.status === 'Hoàn thành';

          newOrders.push({
            id: orderId,
            code: orderCode,
            commandIds: [cmdId.toString()],
            vehicleIds,
            relationType,
            status: isCompleted ? 'COMPLETED' : 'ACTIVE',
            createdAt: existingOrder?.createdAt ?? new Date().toISOString(),
            completedAt: isCompleted ? (existingOrder?.completedAt ?? new Date().toISOString()) : undefined,
            notes: existingOrder?.notes ?? `Ghép lệnh ${orderCode}`,
            // Tổng khối lượng ĐÃ CÂN của lệnh (tổng hàng ròng Net từ dbo.Weighing) — Backend tính sẵn
            weighedTons: group[0]?.commandWeighedTons ?? 0,
          });

          for (const item of group) {
            const vId = item.idCard.toString();
            const veh = this.vehicles.find((v) => v.id === vId);
            const tripId = `trip-${item.id}`;
            const existingTrip = options.preserveProgress ? existingTripsById.get(tripId) : undefined;

            // LỊCH SỬ THEO LƯỢT: mỗi dòng dbo.Order = 1 LƯỢT ghép.
            // Đánh dấu lịch sử khi Backend báo isHistoricalRound, HOẶC có lượt mới hơn cùng cặp,
            // HOẶC lệnh đã Hoàn thành. Không dùng latestRowIdByCard toàn cục để hỗ trợ 1 xe chạy nhiều lệnh.
            const isHistoricalRound =
              item.isHistoricalRound === true ||
              latestRowIdByPair.get(`${cmdId}::${item.idCard}`) !== item.id ||
              isCompleted;

            const baseTrip: OrderTrip = existingTrip ?? {
              id: tripId,
              orderId,
              vehicleId: vId,
              plateNumber: item.bsx || veh?.plateNumber || 'UNKNOWN',
              driverName: item.nameUser || veh?.driverName || 'Tài xế vãng lai',
              driverPhone: veh?.driverPhone,
              transportCompany: item.sortCar || veh?.transportCompany || 'Đội xe nội bộ',
              step: 'GATE_IN',
              notes: `Chuyến ghép xe ${item.bsx} vào lệnh ${orderCode}`,
            };

            // Object MỚI (spread) — không sửa trực tiếp chuyến đang có trong store
            const trip: OrderTrip = { ...baseTrip, orderRowId: item.id, isHistoricalRound };

            if (isHistoricalRound) {
              // LƯỢT LỊCH SỬ (đã bị lượt mới hơn thay thế) ⇒ LUÔN HOÀN TẤT
              trip.step = 'COMPLETED';
              trip.completedTime = trip.completedTime ?? new Date().toISOString();
            } else if (item.cardStatus === true) {
              // Lượt hiện tại: xe đã rời trạm (Rảnh - Sẵn sàng) ⇒ HOÀN TẤT
              trip.step = 'COMPLETED';
              trip.completedTime = trip.completedTime ?? new Date().toISOString();
            } else if (existingTrip && existingTrip.step !== 'COMPLETED') {
              // Xe đang vận hành (chuyến chưa hoàn tất) → giữ nguyên tiến trình & khối lượng cân
              trip.step = existingTrip.step;
            } else if (existingTrip && item.cardStatus !== false) {
              // Không có tín hiệu rõ ràng từ DB (xe vãng lai / thiếu dòng dbo.Card) → giữ nguyên
              trip.step = existingTrip.step;
            } else {
              // Xe ĐANG TRONG TRẠM (Card.Status = false) nhưng chuyến cũ đã COMPLETED
              // ⇒ GHÉP LẠI một xe đã từng chạy ở lệnh này: khởi tạo LƯỢT MỚI đang vận hành
              //    và XÓA dữ liệu cân của lần chạy trước.
              trip.step = 'GATE_IN';
              trip.completedTime = undefined;
              trip.firstWeight = undefined;
              trip.firstWeightTime = undefined;
              trip.secondWeight = undefined;
              trip.secondWeightTime = undefined;
              trip.netWeight = undefined;
              trip.notes = `Ghép lại xe ${item.bsx} vào lệnh ${orderCode}`;
            }

            // ===== DỮ LIỆU CÂN THỰC TẾ từ dbo.Weighing (đơn vị kg) =====
            // Chỉ ghi đè khi CSDL thực sự CÓ số liệu (tránh xoá giá trị đang có khi thiếu phiếu cân).
            if (item.firstWeigh !== undefined) {
              trip.firstWeight = item.firstWeigh;
              trip.firstWeightTime = trip.firstWeightTime ?? new Date().toISOString();
            }
            if (item.secondWeigh !== undefined) {
              trip.secondWeight = item.secondWeigh;
              trip.secondWeightTime = trip.secondWeightTime ?? new Date().toISOString();
            }
            if (item.netWeight !== undefined) trip.netWeight = item.netWeight;
            if (item.weighTicketNo) trip.weighTicketNo = item.weighTicketNo;
            if (item.weighDate) trip.weighDate = item.weighDate;
            if (item.weighTime) trip.weighTime = item.weighTime;
            if (item.commandDepot) trip.commandDepot = item.commandDepot;

            // ===== TIẾN TRÌNH 5 BƯỚC CHUẨN & LỊCH SỬ ĐIỂM KIỂM SOÁT =====
            trip.warehouseScanLogs = item.warehouseScanLogs
              ? item.warehouseScanLogs.map((l) => ({ ...l }))
              : [];

            if (item.steps && item.steps.length === 5) {
              trip.timeline = item.steps.map((s) => ({ ...s }));
              const tareWeighStep = item.steps.find((s) => s.stepCode === 'TARE_WEIGH');
              const grossWeighStep = item.steps.find((s) => s.stepCode === 'GROSS_WEIGH');
              if (tareWeighStep?.timestamp) trip.firstWeightTime = tareWeighStep.timestamp;
              if (grossWeighStep?.timestamp) trip.secondWeightTime = grossWeighStep.timestamp;
            } else {
              trip.timeline = buildDefaultTimeline(trip);
            }

            newTrips.push(trip);
          }
        });

        // LỊCH SỬ THEO LƯỢT: GIỮ NGUYÊN tất cả các chuyến — mỗi dòng dbo.Order là 1 lượt,
        // trip.id = `trip-{Order.Id}` nên KHÔNG trùng key giữa các lượt khác nhau.
        // Luôn gán (kể cả rỗng) để phản ánh đúng dữ liệu dbo.Order hiện có trong CSDL.
        this.orders = newOrders;
        this.trips = newTrips;
        saveStorage(STORAGE_KEYS.ORDERS, this.orders);
        saveStorage(STORAGE_KEYS.TRIPS, this.trips);
      }

      this.isLoadedFromBackend = true;
      this.notify();
    } catch (err) {
      console.warn('Backend chưa sẵn sàng hoặc gặp lỗi mạng:', err);
    }
  }

  // -------------------------------------------------------------
  // COMMANDS CRUD
  // -------------------------------------------------------------
  async addCommand(cmd: Omit<Command, 'id' | 'createdAt' | 'completedWeight'>): Promise<Command> {
    // Chờ API Backend xác nhận lưu thành công vào dbo.command trước khi chốt danh sách hiển thị.
    // Nếu CSDL/Backend báo lỗi (vượt độ dài, trùng mã...), ném lỗi để modal giữ nguyên dữ liệu cho người dùng sửa.
    const created = await commandApi.createCommand(cmd);
    this.commands = [created, ...this.commands.filter((c) => c.id !== created.id)];
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    this.fetchInitialData({ preserveProgress: true }).catch((err) =>
      console.warn('Lỗi đồng bộ danh sách sau khi tạo lệnh:', err)
    );
    return created;
  }

  async updateCommand(id: string, updates: Partial<Command>): Promise<void> {
    const updated = await commandApi.updateCommand(id, updates);
    this.commands = this.commands.map((c) => (c.id === id ? { ...c, ...updated } : c));
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    // ĐỒNG BỘ 2 CHIỀU: sau khi sửa lệnh (kể cả đổi trạng thái) → nạp lại cả commands & orders
    // để tab Điều Phối Ghép Lệnh luôn khớp với tab Quản Lý Lệnh.
    await this.fetchInitialData({ preserveProgress: true }).catch((err) =>
      console.warn('Lỗi đồng bộ danh sách sau khi sửa lệnh:', err)
    );
  }

  async deleteCommand(id: string) {
    this.commands = this.commands.filter((c) => c.id !== id);
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    try {
      await commandApi.deleteCommand(id);
    } catch (error) {
      console.warn('Lỗi gọi API deleteCommand:', error);
    }
  }

  async bulkDeleteCommands(ids: string[]) {
    const idSet = new Set(ids);
    this.commands = this.commands.filter((c) => !idSet.has(c.id));
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    try {
      await commandApi.bulkDeleteCommands(ids);
    } catch (error) {
      console.warn('Lỗi gọi API bulkDeleteCommands:', error);
    }
  }

  async bulkUpdateCommandStatus(ids: string[], status: CommandStatus) {
    const idSet = new Set(ids);
    this.commands = this.commands.map((c) => (idSet.has(c.id) ? { ...c, status } : c));
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    try {
      await commandApi.bulkUpdateCommandStatus(ids, status);
      // ĐỒNG BỘ 2 CHIỀU: trạng thái lệnh vừa đổi ở tab Quản Lý Lệnh → nạp lại ngay để
      // tab Điều Phối Ghép Lệnh cập nhật "Đã hoàn thành"/"Đang điều phối" tương ứng.
      await this.fetchInitialData({ preserveProgress: true });
    } catch (error) {
      console.warn('Lỗi gọi API bulkUpdateCommandStatus:', error);
    }
  }

  // -------------------------------------------------------------
  // VEHICLES CRUD
  // -------------------------------------------------------------
  addVehicle(veh: Omit<VehicleCard, 'id' | 'lastActiveAt' | 'activeTripId'>): VehicleCard {
    const newId = `veh-${Date.now()}`;
    const cleanPlate = veh.plateNumber.trim().toUpperCase();
    const autoCardNo = veh.cardNo?.trim().toUpperCase() || `XE-${cleanPlate.replace(/[^A-Z0-9]/g, '')}`;
    const newVehicle: VehicleCard = {
      ...veh,
      id: newId,
      plateNumber: cleanPlate,
      trailerPlate: veh.trailerPlate?.trim().toUpperCase(),
      cardNo: autoCardNo,
      lastActiveAt: new Date().toISOString(),
    };
    this.vehicles = [newVehicle, ...this.vehicles];
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    this.notify();

    // Async sync to backend
    vehicleApi.createVehicle(newVehicle)
      .then((created) => {
        this.vehicles = this.vehicles.map((v) => (v.id === newId ? created : v));
        saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
        this.notify();
      })
      .catch((err) => {
        console.warn('Lỗi đồng bộ thêm xe lên CSDL:', err);
      });

    return newVehicle;
  }

  async updateVehicle(id: string, updates: Partial<VehicleCard>) {
    this.vehicles = this.vehicles.map((v) => {
      if (v.id === id) {
        return {
          ...v,
          ...updates,
          plateNumber: updates.plateNumber ? updates.plateNumber.trim().toUpperCase() : v.plateNumber,
          trailerPlate: updates.trailerPlate !== undefined ? updates.trailerPlate.trim().toUpperCase() : v.trailerPlate,
          cardNo: updates.cardNo ? updates.cardNo.trim().toUpperCase() : v.cardNo,
        };
      }
      return v;
    });
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    this.notify();

    try {
      await vehicleApi.updateVehicle(id, updates);
      await this.fetchInitialData({ preserveProgress: true });
    } catch (error) {
      console.warn('Lỗi gọi API updateVehicle:', error);
    }
  }

  async deleteVehicle(id: string) {
    this.vehicles = this.vehicles.filter((v) => v.id !== id);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    this.notify();

    try {
      await vehicleApi.deleteVehicle(id);
      await this.fetchInitialData({ preserveProgress: true });
    } catch (error) {
      console.warn('Lỗi gọi API deleteVehicle:', error);
    }
  }

  async updateVehicleStatus(id: string, status: VehicleStatus) {
    this.vehicles = this.vehicles.map((v) => (v.id === id ? { ...v, status } : v));
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    this.notify();

    try {
      await vehicleApi.updateVehicleStatus(id, status);
      await this.fetchInitialData({ preserveProgress: true });
    } catch (error) {
      console.warn('Lỗi gọi API updateVehicleStatus:', error);
    }
  }

  findVehicleByCardOrPlate(identifier: string): VehicleCard | undefined {
    const clean = identifier.trim().toUpperCase();
    return this.vehicles.find(
      (v) =>
        v.cardNo.toUpperCase() === clean ||
        v.plateNumber.toUpperCase() === clean ||
        (v.cardNumberFormatted || '').toUpperCase() === clean ||
        (v.cardUid || '').toUpperCase() === clean
    );
  }

  // -------------------------------------------------------------
  // PHYSICAL CARDS CRUD (dbo.Card)
  // -------------------------------------------------------------
  async createCard(payload: CreateCardPayload): Promise<PhysicalCard> {
    const created = await cardApi.createCard(payload);
    await this.fetchInitialData({ preserveProgress: true });
    return created;
  }

  async updateCard(idCard: number, payload: UpdateCardPayload): Promise<PhysicalCard> {
    const updated = await cardApi.updateCard(idCard, payload);
    await this.fetchInitialData({ preserveProgress: true });
    return updated;
  }

  async unassignCard(idCard: number): Promise<void> {
    await cardApi.unassignCard(idCard);
    await this.fetchInitialData({ preserveProgress: true });
  }

  async updateCardStatus(idCard: number, isActive: boolean): Promise<PhysicalCard> {
    const updated = await cardApi.updateCardStatus(idCard, isActive);
    await this.fetchInitialData({ preserveProgress: true });
    return updated;
  }

  async deleteCard(idCard: number, keepVehicle = true): Promise<void> {
    await cardApi.deleteCard(idCard, keepVehicle);
    await this.fetchInitialData({ preserveProgress: true });
  }

  // -------------------------------------------------------------
  // DISPATCH ORDERS & GHÉP LỆNH (Map dbo.Order)
  // -------------------------------------------------------------
  async createDispatchOrder(
    commandIds: string[],
    vehicleIds: string[],
    notes?: string
  ): Promise<{ order: DispatchOrder; orders: DispatchOrder[]; trips: OrderTrip[] } | null> {
    const uniqueCommandIds = [...new Set(commandIds.map((id) => String(id).trim()).filter(Boolean))];
    const uniqueVehicleIds = [...new Set(vehicleIds.map((id) => String(id).trim()).filter(Boolean))];
    if (uniqueCommandIds.length === 0 || uniqueVehicleIds.length === 0) return null;

    const trimmedNotes = notes?.trim() || undefined;
    const numCmds = uniqueCommandIds.map(Number).filter((n) => !isNaN(n) && n > 0);
    const numVehs = uniqueVehicleIds.map(Number).filter((n) => !isNaN(n) && n > 0);

    // Chờ Backend kiểm tra ràng buộc (chống trùng, xe bận/khóa, độ dài ghi chú) và ghi transaction
    // thành công vào SQL Server trước khi cập nhật state UI. Nếu có lỗi sẽ ném exception để modal giữ nguyên dữ liệu.
    if (numCmds.length > 0 && numVehs.length > 0) {
      await orderApi.batchDispatch({
        commandIds: numCmds,
        vehicleIds: numVehs,
        notes: trimmedNotes,
      });
    }

    const nowTs = Date.now();
    const updatedOrderMap = new Map<string, DispatchOrder>();
    const newlyCreatedOrders: DispatchOrder[] = [];
    const targetOrders: DispatchOrder[] = [];
    const newTrips: OrderTrip[] = [];
    const activeTripByVehicleId = new Map<string, string>();

    for (const cmdId of uniqueCommandIds) {
      const cmd = this.commands.find((c) => c.id === cmdId);
      const orderId = `dsp-cmd-${cmdId}`;
      const orderCode = `DSP-${cmd?.code || cmdId}`;
      const existingOrder = this.orders.find((o) => o.id === orderId);

      // Xe đang vận hành trên lệnh này giữ nguyên; chỉ nối thêm xe chưa có chuyến đang chạy trên lệnh này
      const existingActiveTripsForOrder = this.trips.filter(
        (t) => t.orderId === orderId && t.step !== 'COMPLETED' && t.isHistoricalRound !== true
      );
      const existingActiveVehSet = new Set(existingActiveTripsForOrder.map((t) => t.vehicleId));

      const mergedVehicleIds = [
        ...new Set([...(existingOrder?.vehicleIds ?? []), ...uniqueVehicleIds]),
      ];

      let relationType: RelationType = '1-1';
      if (uniqueCommandIds.length > 1 && mergedVehicleIds.length === 1) {
        relationType = 'N-1';
      } else if (uniqueCommandIds.length > 1 && mergedVehicleIds.length > 1) {
        relationType = 'N-N';
      } else if (mergedVehicleIds.length > 1) {
        relationType = '1-N';
      }

      const orderObj: DispatchOrder = {
        id: orderId,
        code: orderCode,
        commandIds: [cmdId],
        vehicleIds: mergedVehicleIds,
        relationType,
        status: 'ACTIVE',
        createdAt: existingOrder?.createdAt ?? new Date().toISOString(),
        notes: trimmedNotes ?? existingOrder?.notes,
        weighedTons: existingOrder?.weighedTons ?? cmd?.completedWeight ?? 0,
      };

      targetOrders.push(orderObj);
      if (existingOrder) {
        updatedOrderMap.set(orderId, orderObj);
      } else {
        newlyCreatedOrders.push(orderObj);
      }

      uniqueVehicleIds.forEach((vId, vIdx) => {
        if (existingActiveVehSet.has(vId)) return;
        const veh = this.vehicles.find((v) => v.id === vId);
        const tripId = `trip-pending-${nowTs}-${cmdId}-${vId}-${vIdx}`;
        const trip: OrderTrip = {
          id: tripId,
          orderId,
          vehicleId: vId,
          plateNumber: veh ? veh.plateNumber : 'UNKNOWN',
          driverName: veh ? veh.driverName : 'Chưa có tên',
          driverPhone: veh?.driverPhone,
          transportCompany: veh?.transportCompany,
          step: 'GATE_IN',
          notes: trimmedNotes || existingOrder?.notes || `Chuyến theo lệnh ${orderCode}`,
        };
        newTrips.push(trip);
        activeTripByVehicleId.set(vId, tripId);
      });
    }

    this.vehicles = this.vehicles.map((v) => {
      if (uniqueVehicleIds.includes(v.id)) {
        return {
          ...v,
          status: 'Đang trong trạm (In-Station)',
          activeTripId: activeTripByVehicleId.get(v.id) ?? v.activeTripId,
          lastActiveAt: new Date().toISOString(),
        };
      }
      return v;
    });

    const cmdIdSet = new Set(uniqueCommandIds);
    this.commands = this.commands.map((c) => {
      if (cmdIdSet.has(c.id)) {
        return {
          ...c,
          status: 'Đang chạy',
          ...(trimmedNotes ? { notes: trimmedNotes } : {}),
        };
      }
      return c;
    });

    this.orders = [
      ...newlyCreatedOrders,
      ...this.orders.map((o) => updatedOrderMap.get(o.id) ?? o),
    ];

    // Bảo toàn toàn bộ chuyến đang chạy ở các lệnh khác (cho phép 1 xe chạy nhiều lệnh đồng thời)
    this.trips = [...newTrips, ...this.trips];

    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    if (numCmds.length > 0 && numVehs.length > 0) {
      await this.fetchInitialData({ preserveProgress: true }).catch((err) =>
        console.warn('Lỗi đồng bộ dữ liệu sau khi ghép lệnh:', err)
      );
    }

    return { order: targetOrders[0], orders: targetOrders, trips: newTrips };
  }

  // Advance truck step independently & directional scale logic
  advanceTripStep(
    tripId: string, 
    targetStep?: GateStep,
    weights?: { firstWeight?: number; secondWeight?: number; netWeight?: number; operator?: string; notes?: string }
  ) {
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip) return;

    const order = this.orders.find((o) => o.id === trip.orderId);
    const primaryCommand = order?.commandIds.length
      ? this.commands.find((c) => c.id === order.commandIds[0])
      : undefined;

    const stepFlow: GateStep[] = ['GATE_IN', 'SCALE_1', 'LOADING_UNLOADING', 'SCALE_2', 'GATE_OUT', 'COMPLETED'];
    let nextStep: GateStep = targetStep || 'GATE_IN';
    if (!targetStep) {
      const currIdx = stepFlow.indexOf(trip.step);
      nextStep = currIdx < stepFlow.length - 1 ? stepFlow[currIdx + 1] : 'COMPLETED';
    }

    const nowIso = new Date().toISOString();
    const updatedTrip: OrderTrip = {
      ...trip,
      step: nextStep,
      notes: weights?.notes !== undefined ? weights.notes : trip.notes,
      scaleOperator: weights?.operator || trip.scaleOperator,
    };

    if (weights?.firstWeight !== undefined) {
      updatedTrip.firstWeight = weights.firstWeight;
      updatedTrip.firstWeightTime = nowIso;
    }
    if (weights?.secondWeight !== undefined) {
      updatedTrip.secondWeight = weights.secondWeight;
      updatedTrip.secondWeightTime = nowIso;
    }

    if (weights?.netWeight !== undefined) {
      updatedTrip.netWeight = weights.netWeight;
    } else if (updatedTrip.firstWeight !== undefined && updatedTrip.secondWeight !== undefined) {
      updatedTrip.netWeight = Math.abs(Number((updatedTrip.firstWeight - updatedTrip.secondWeight).toFixed(2)));
    }

    if (nextStep === 'COMPLETED') {
      updatedTrip.completedTime = nowIso;

      const otherActiveVehicleIds = new Set(
        this.trips
          .filter(
            (t) =>
              t.id !== tripId &&
              Boolean(order?.id) &&
              t.orderId !== order?.id &&
              t.step !== 'COMPLETED' &&
              t.isHistoricalRound !== true
          )
          .map((t) => String(t.vehicleId ?? '').trim())
          .filter(Boolean)
      );

      this.vehicles = this.vehicles.map((v) => {
        if (v.id === updatedTrip.vehicleId && !otherActiveVehicleIds.has(String(v.id))) {
          return {
            ...v,
            status: 'Rảnh (Idle)',
            activeTripId: undefined,
            lastActiveAt: nowIso,
          };
        }
        return v;
      });

      let reachedCommandId: string | null = null;
      const hasMidWeighingOtherTrip = Boolean(order?.id) && this.trips.some(
        (t) =>
          t.id !== tripId &&
          t.orderId === order!.id &&
          t.step !== 'COMPLETED' &&
          t.isHistoricalRound !== true &&
          t.firstWeight !== undefined &&
          t.firstWeight > 0 &&
          t.secondWeight === undefined &&
          t.netWeight === undefined
      );

      if (updatedTrip.netWeight && primaryCommand) {
        this.commands = this.commands.map((cmd) => {
          if (cmd.id === primaryCommand.id) {
            const newCompleted = Number(((cmd.completedWeight || 0) + (updatedTrip.netWeight || 0)).toFixed(2));
            // Đạt chỉ tiêu khối lượng (chỉ tiêu > 0, đơn vị kg) & không còn xe kẹt giữa 2 lần cân → tự động Hoàn thành
            const isReached = cmd.targetWeight > 0 && newCompleted >= cmd.targetWeight && !hasMidWeighingOtherTrip;
            const newStatus = isReached ? 'Hoàn thành' : cmd.status;

            if (isReached && cmd.status !== 'Hoàn thành') {
              reachedCommandId = cmd.id;
            }

            return {
              ...cmd,
              completedWeight: newCompleted,
              status: newStatus,
            };
          }
          return cmd;
        });
      }

      if (reachedCommandId && order) {
        this.orders = this.orders.map((o) =>
          o.id === order.id ? { ...o, status: 'COMPLETED', completedAt: nowIso } : o
        );

        const numCmd = Number(reachedCommandId);
        const activeOrderCards = this.trips
          .filter(
            (t) =>
              t.orderId === order.id &&
              t.step !== 'COMPLETED' &&
              t.isHistoricalRound !== true
          )
          .map((t) => Number(t.vehicleId))
          .filter((n) => Number.isInteger(n) && n > 0);

        if (Number.isInteger(numCmd) && numCmd > 0) {
          orderApi
            .completeOrder({
              commandIds: [numCmd],
              cardIds: activeOrderCards,
              releaseVehicles: true,
            })
            .then(() => this.fetchInitialData({ preserveProgress: true }))
            .catch((err) => console.warn('Lỗi đồng bộ tự động hoàn thành lệnh theo khối lượng:', err));
        }
      } else if (!otherActiveVehicleIds.has(String(updatedTrip.vehicleId))) {
        // Giải phóng duy nhất xe vừa hoàn tất chuyến nếu xe không chạy ở lệnh khác
        const releasedCardNum = Number(updatedTrip.vehicleId);
        const cardIdToSend = isNaN(releasedCardNum) ? 0 : releasedCardNum;
        const releasedPlate =
          updatedTrip.plateNumber || this.vehicles.find((v) => v.id === updatedTrip.vehicleId)?.plateNumber;
        if (cardIdToSend > 0 || releasedPlate) {
          orderApi
            .completeVehicle(cardIdToSend, releasedPlate)
            .then(() => this.fetchInitialData({ preserveProgress: true }))
            .catch((err) => console.warn('Lỗi gọi API completeVehicle (giải phóng xe):', err));
        }
      }
    }

    this.trips = this.trips.map((t) => (t.id === tripId ? updatedTrip : t));

    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();
  }

  // Detach a single vehicle from an order (Map DELETE dbo.Order)
  async detachVehicleFromOrder(tripId: string) {
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip) return;

    const order = this.orders.find((o) => o.id === trip.orderId);
    const primaryCmdId = order?.commandIds[0];

    const remainingTrips = this.trips.filter((t) => t.id !== tripId);
    const otherActiveTripForVehicle = remainingTrips.find(
      (t) =>
        t.vehicleId === trip.vehicleId &&
        t.step !== 'COMPLETED' &&
        t.isHistoricalRound !== true
    );

    // Chỉ giải phóng trạng thái xe về Rảnh nếu xe KHÔNG còn chuyến nào đang chạy ở các lệnh khác
    this.vehicles = this.vehicles.map((v) =>
      v.id === trip.vehicleId
        ? otherActiveTripForVehicle
          ? { ...v, activeTripId: otherActiveTripForVehicle.id }
          : { ...v, status: 'Rảnh (Idle)', activeTripId: undefined }
        : v
    );

    this.trips = remainingTrips;

    this.orders = this.orders.map((o) => {
      if (o.id === trip.orderId) {
        const remainingVehs = o.vehicleIds.filter((vId) => vId !== trip.vehicleId);
        return { ...o, vehicleIds: remainingVehs };
      }
      return o;
    });

    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    this.notify();

    // Gọi API xóa khỏi dbo.Order
    if (primaryCmdId) {
      try {
        const cardNum = Number(trip.vehicleId);
        const cmdNum = Number(primaryCmdId);
        if (!isNaN(cardNum) && !isNaN(cmdNum)) {
          // TÁCH THEO LƯỢT: chỉ xoá ĐÚNG LƯỢT đang thao tác (theo dbo.Order.Id),
          // GIỮ NGUYÊN các lượt lịch sử khác của cùng cặp xe–lệnh.
          await orderApi.detachVehicle({ cardId: cardNum, commandId: cmdNum, orderId: trip.orderRowId });
          await this.fetchInitialData({ preserveProgress: true });
        }
      } catch (err) {
        console.warn('Lỗi gọi API detachVehicle:', err);
      }
    }
  }

  // Alias tương thích cho thao tác gỡ xe khỏi 1 lệnh
  async removeVehicleFromOrder(tripId: string) {
    return this.detachVehicleFromOrder(tripId);
  }

  // Attach an additional vehicle into an existing order (Map INSERT dbo.Order)
  async attachVehicleToOrder(orderId: string, vehicleId: string) {
    const order = this.orders.find((o) => o.id === orderId);
    const vehicle = this.vehicles.find((v) => v.id === vehicleId);
    if (!order || !vehicle) return;

    const alreadyActiveInOrder = this.trips.some(
      (t) =>
        t.orderId === orderId &&
        t.vehicleId === vehicleId &&
        t.step !== 'COMPLETED' &&
        t.isHistoricalRound !== true
    );
    if (alreadyActiveInOrder) return;

    const newTrip: OrderTrip = {
      id: `trip-pending-${Date.now()}-${vehicleId}`,
      orderId,
      vehicleId,
      plateNumber: vehicle.plateNumber,
      driverName: vehicle.driverName,
      driverPhone: vehicle.driverPhone,
      transportCompany: vehicle.transportCompany,
      step: 'GATE_IN',
      notes: `Bổ sung xe vào lệnh ${order.code}`,
    };

    this.vehicles = this.vehicles.map((v) =>
      v.id === vehicleId
        ? {
            ...v,
            status: 'Đang trong trạm (In-Station)',
            activeTripId: newTrip.id,
            lastActiveAt: new Date().toISOString(),
          }
        : v
    );

    this.orders = this.orders.map((o) => {
      if (o.id === orderId) {
        const updatedVehs = [...new Set([...o.vehicleIds, vehicleId])];
        let relType = o.relationType;
        if (o.commandIds.length === 1 && updatedVehs.length > 1) relType = '1-N';
        if (o.commandIds.length > 1 && updatedVehs.length > 1) relType = 'N-N';
        return { ...o, vehicleIds: updatedVehs, relationType: relType };
      }
      return o;
    });

    // Bảo toàn các chuyến đang chạy của xe này ở các lệnh khác
    this.trips = [newTrip, ...this.trips];

    // ĐỒNG BỘ 2 CHIỀU: bổ sung xe vào lệnh → lệnh chuyển sang "Đang chạy"
    // (khớp dbo.command.Status = 1 do Backend đồng bộ).
    const orderCmdIdSet = new Set(order.commandIds);
    this.commands = this.commands.map((c) =>
      orderCmdIdSet.has(c.id) && c.status === 'Không kích hoạt' ? { ...c, status: 'Đang chạy' } : c
    );

    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    // Gọi API lưu vào dbo.Order
    const primaryCmdId = order.commandIds[0];
    if (primaryCmdId) {
      try {
        const cardNum = Number(vehicleId);
        const cmdNum = Number(primaryCmdId);
        if (!isNaN(cardNum) && !isNaN(cmdNum)) {
          await orderApi.attachVehicle({ cardId: cardNum, commandId: cmdNum });
          // Nạp lại sau khi ghi để cả 2 tab khớp dữ liệu tức thì
          await this.fetchInitialData({ preserveProgress: true });
        }
      } catch (err) {
        console.warn('Lỗi gọi API attachVehicle:', err);
      }
    }
  }

  async updateDispatchOrder(payload: {
    orderId: string;
    commandId: number;
    code: string;
    customer: string;
    seller?: string;
    depot?: string;
    material: string;
    type: CommandType;
    targetWeight: number;
    notes?: string;
    addCardIds: number[];
    removeCardIds: number[];
  }) {
    await orderApi.updateOrder(payload.commandId, {
      commandId: payload.commandId,
      code: payload.code,
      customer: payload.customer,
      seller: payload.seller ?? '',
      depot: payload.depot ?? 'Kho 1',
      material: payload.material,
      type: payload.type,
      targetWeight: payload.targetWeight,
      notes: payload.notes ?? '',
      addCardIds: payload.addCardIds,
      removeCardIds: payload.removeCardIds,
    });

    const cmdIdStr = payload.commandId.toString();
    const orderCode = `DSP-${payload.code}`;

    this.commands = this.commands.map((c) =>
      c.id === cmdIdStr
        ? {
            ...c,
            code: payload.code,
            customer: payload.customer,
            seller: payload.seller || undefined,
            depot: payload.depot || c.depot,
            material: payload.material,
            type: payload.type,
            targetWeight: payload.targetWeight,
            notes: payload.notes ?? c.notes,
          }
        : c
    );

    this.orders = this.orders.map((o) =>
      o.id === payload.orderId
        ? {
            ...o,
            code: orderCode,
            notes: payload.notes || o.notes,
          }
        : o
    );

    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    this.notify();

    await this.fetchInitialData({ preserveProgress: true });
  }

  completeOrder(orderId: string) {
    if (!orderId || !String(orderId).trim()) {
      console.warn('completeOrder: orderId rỗng hoặc không hợp lệ');
      return;
    }

    const order = this.orders.find((o) => Boolean(o.id) && o.id === orderId);
    if (!order) {
      console.warn('completeOrder: không tìm thấy lệnh với id:', orderId);
      return;
    }

    const cleanCmdIds = (order.commandIds || [])
      .map((id) => String(id ?? '').trim())
      .filter((id) => id.length > 0);
    const numCmds = cleanCmdIds
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    if (numCmds.length === 0) {
      console.warn('completeOrder: commandIds không hợp lệ:', order.commandIds);
      return;
    }

    const nowIso = new Date().toISOString();
    // CHỈ lấy các chuyến ĐANG VẬN HÀNH của ĐÚNG lệnh này (tuyệt đối không lấy các lượt lịch sử cũ
    // hoặc xe đã chuyển sang chạy lệnh khác).
    const activeOrderTrips = this.trips.filter(
      (t) => Boolean(t.orderId) && t.orderId === orderId && t.step !== 'COMPLETED' && t.isHistoricalRound !== true
    );
    const activeVehicleIds = new Set(
      activeOrderTrips.map((t) => String(t.vehicleId ?? '').trim()).filter(Boolean)
    );

    // Kiểm tra thêm: xe nào đang đồng thời chạy ở lệnh khác thì không giải phóng trạng thái Rảnh cục bộ
    const otherActiveVehicleIds = new Set(
      this.trips
        .filter(
          (t) =>
            Boolean(t.orderId) &&
            t.orderId !== orderId &&
            t.step !== 'COMPLETED' &&
            t.isHistoricalRound !== true
        )
        .map((t) => String(t.vehicleId ?? '').trim())
        .filter(Boolean)
    );

    this.trips = this.trips.map((t) =>
      t.orderId === orderId && t.step !== 'COMPLETED'
        ? { ...t, step: 'COMPLETED', completedTime: nowIso }
        : t
    );

    this.vehicles = this.vehicles.map((v) =>
      activeVehicleIds.has(String(v.id)) && !otherActiveVehicleIds.has(String(v.id))
        ? { ...v, status: 'Rảnh (Idle)', activeTripId: undefined }
        : v
    );

    this.orders = this.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'COMPLETED', completedAt: nowIso } : o
    );

    // ĐỒNG BỘ 2 CHIỀU (chiều Web ➔ DB): CHỈ cập nhật đúng các command thuộc lệnh vừa hoàn tất.
    const orderCmdIdSet = new Set(cleanCmdIds);
    this.commands = this.commands.map((c) =>
      Boolean(c.id) && orderCmdIdSet.has(String(c.id).trim())
        ? { ...c, status: 'Hoàn thành' as CommandStatus }
        : c
    );

    saveStorage(STORAGE_KEYS.TRIPS, this.trips);
    saveStorage(STORAGE_KEYS.VEHICLES, this.vehicles);
    saveStorage(STORAGE_KEYS.ORDERS, this.orders);
    saveStorage(STORAGE_KEYS.COMMANDS, this.commands);
    this.notify();

    // PERSIST 1: dbo.command.Status = 2 và chỉ giải phóng xe thuộc lượt hiện hành của đúng lệnh này
    // (một transaction ở Backend: POST /api/orders/complete-order).
    const numCards = Array.from(activeVehicleIds)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    const persistOrderSync = orderApi
      .completeOrder({ commandIds: numCmds, cardIds: numCards, releaseVehicles: true })
      .catch((err) => {
        console.warn('Lỗi gọi API completeOrder (đồng bộ dbo.command.Status = 2):', err);
        return null;
      });

    // PERSIST 2: chỉ giải phóng dự phòng cho XE VÃNG LAI có ID tạm (không phải số CardId thực)
    activeOrderTrips.forEach((t) => {
      const cardNum = Number(t.vehicleId);
      if (isNaN(cardNum) || cardNum <= 0) {
        const plate = t.plateNumber || this.vehicles.find((v) => v.id === t.vehicleId)?.plateNumber;
        if (plate) {
          orderApi.completeVehicle(0, plate).catch((err) =>
            console.warn('Lỗi gọi API completeVehicle (xe vãng lai):', err)
          );
        }
      }
    });

    // ĐỒNG BỘ LẠI sau khi ghi thành công để 2 tab khớp dữ liệu tức thì
    // (chỉ nạp lại khi API thành công, tránh ghi đè trạng thái vừa hoàn tất khi backend lỗi).
    persistOrderSync.then((result) => {
      if (result) {
        this.fetchInitialData({ preserveProgress: true }).catch((err) =>
          console.warn('Lỗi đồng bộ lại sau khi hoàn tất lệnh:', err)
        );
      }
    });
  }

  // -------------------------------------------------------------
  // SCALE HARDWARE SIMULATION
  // -------------------------------------------------------------
  setSimulatedScaleWeight(weightTons: number, isStable = true) {
    this.scaleReading = {
      ...this.scaleReading,
      currentWeight: Number(weightTons.toFixed(2)),
      isStable,
      isZero: weightTons === 0,
      lastUpdated: new Date().toISOString(),
    };
    this.notify();
  }

  zeroScale() {
    this.setSimulatedScaleWeight(0.00, true);
  }
}

export const dispatchStore = new DispatchStoreManager();

export function useStore() {
  const [state, setState] = useState(dispatchStore.getState());

  useEffect(() => {
    return dispatchStore.subscribe(() => {
      setState(dispatchStore.getState());
    });
  }, []);

  return {
    ...state,
    setActiveTab: (tab: AppTab) => dispatchStore.setActiveTab(tab),
    setSearchQuery: (q: string) => dispatchStore.setSearchQuery(q),
    toggleDarkMode: () => dispatchStore.toggleDarkMode(),
    resetAllData: () => dispatchStore.resetAllData(),
    fetchInitialData: (options?: { preserveProgress?: boolean }) => dispatchStore.fetchInitialData(options),
    // Commands
    addCommand: (cmd: Omit<Command, 'id' | 'createdAt' | 'completedWeight'>) => dispatchStore.addCommand(cmd),
    updateCommand: (id: string, updates: Partial<Command>) => dispatchStore.updateCommand(id, updates),
    deleteCommand: (id: string) => dispatchStore.deleteCommand(id),
    bulkDeleteCommands: (ids: string[]) => dispatchStore.bulkDeleteCommands(ids),
    bulkUpdateCommandStatus: (ids: string[], status: CommandStatus) => dispatchStore.bulkUpdateCommandStatus(ids, status),
    // Vehicles
    addVehicle: (veh: Omit<VehicleCard, 'id' | 'lastActiveAt' | 'activeTripId'>) => dispatchStore.addVehicle(veh),
    updateVehicle: (id: string, updates: Partial<VehicleCard>) => dispatchStore.updateVehicle(id, updates),
    deleteVehicle: (id: string) => dispatchStore.deleteVehicle(id),
    updateVehicleStatus: (id: string, status: VehicleStatus) => dispatchStore.updateVehicleStatus(id, status),
    findVehicleByCardOrPlate: (q: string) => dispatchStore.findVehicleByCardOrPlate(q),
    // Physical Cards
    createCard: (payload: CreateCardPayload) => dispatchStore.createCard(payload),
    updateCard: (idCard: number, payload: UpdateCardPayload) => dispatchStore.updateCard(idCard, payload),
    unassignCard: (idCard: number) => dispatchStore.unassignCard(idCard),
    updateCardStatus: (idCard: number, isActive: boolean) => dispatchStore.updateCardStatus(idCard, isActive),
    deleteCard: (idCard: number, keepVehicle?: boolean) => dispatchStore.deleteCard(idCard, keepVehicle),
    // Dispatch & Trips
    createDispatchOrder: (cIds: string[], vIds: string[], notes?: string) => dispatchStore.createDispatchOrder(cIds, vIds, notes),
    advanceTripStep: (tId: string, step?: GateStep, weights?: { firstWeight?: number; secondWeight?: number; netWeight?: number; operator?: string; notes?: string }) => dispatchStore.advanceTripStep(tId, step, weights),
    detachVehicleFromOrder: (tId: string) => dispatchStore.detachVehicleFromOrder(tId),
    attachVehicleToOrder: (oId: string, vId: string) => dispatchStore.attachVehicleToOrder(oId, vId),
    updateDispatchOrder: (payload: Parameters<typeof dispatchStore.updateDispatchOrder>[0]) =>
      dispatchStore.updateDispatchOrder(payload),
    completeOrder: (oId: string) => dispatchStore.completeOrder(oId),
    // Scale Hardware Sim
    setSimulatedScaleWeight: (w: number, stable?: boolean) => dispatchStore.setSimulatedScaleWeight(w, stable),
    zeroScale: () => dispatchStore.zeroScale(),
  };
}
