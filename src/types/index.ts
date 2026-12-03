export type CommandType = 'Nhập hàng' | 'Xuất hàng' | 'Vận chuyển nội bộ' | 'Cân dịch vụ';

export type CommandStatus = 'Không kích hoạt' | 'Đang chạy' | 'Hoàn thành';

export interface Command {
  id: string;
  code: string;
  type: CommandType;
  customer: string;
  seller?: string;
  material: string;
  targetWeight: number; // in Metric Tons (Tấn)
  completedWeight: number; // in Metric Tons (Tấn)
  status: CommandStatus;
  notes?: string;
  createdAt: string;
}

export type VehicleStatus = 'Rảnh (Idle)' | 'Đang trong trạm (In-Station)' | 'Tạm khóa (Blocked)';

export interface VehicleCard {
  id: string;
  cardNo: string; // e.g. "XE-29H12345"
  plateNumber: string; // e.g. "29H-123.45"
  trailerPlate?: string; // e.g. "29R-012.34"
  driverName: string;
  driverPhone: string;
  transportCompany: string;
  defaultTareWeight: number; // in Metric Tons
  status: VehicleStatus;
  activeTripId?: string;
  lastActiveAt?: string;
}

export type GateStep = 
  | 'GATE_IN'           // Chờ vào cổng / Check-in
  | 'SCALE_1'           // Cân lần 1 (Gross nếu Nhập, Tare nếu Xuất)
  | 'LOADING_UNLOADING' // Đang bốc dỡ hàng tại kho bãi
  | 'SCALE_2'           // Cân lần 2 (Tare nếu Nhập, Gross nếu Xuất)
  | 'GATE_OUT'          // Kiểm tra cổng ra / In phiếu
  | 'COMPLETED';        // Hoàn tất

export type TripStepCode =
  | 'WEIGH_1'
  | 'WAREHOUSE_IN'
  | 'WAREHOUSE_OUT'
  | 'WEIGH_2';

export type TripStepStatus = 'COMPLETED' | 'CURRENT' | 'PENDING';

export interface TripTimelineImage {
  key: string;
  label: string;
  path: string;
}

export interface WarehouseScanLog {
  inOutId: number;
  direction: 'WAREHOUSE_IN' | 'WAREHOUSE_OUT' | 'WAREHOUSE' | string;
  readerId?: number;
  warehouseName: string;
  expectedWarehouseName?: string;
  scanTime?: string;
  plate?: string;
  ticketNo?: string;
  rawFlag?: string;
  isValid?: boolean | null;
  note?: string;
}

export interface TripTimelineStep {
  stepCode: TripStepCode;
  stepNumber: number;
  label: string;
  status: TripStepStatus;
  timestamp?: string;
  locationOrReaderName?: string;
  valueText?: string;
  ticketNo?: string;
  inOutId?: number;
  note?: string;
  isWarehouseValid?: boolean | null;
  hasWrongWarehouseScan?: boolean;
  scanCount?: number;
  images?: string[];
  imageItems?: TripTimelineImage[];
}

export type RelationType = '1-1' | '1-N' | 'N-1' | 'N-N';

/** Bộ lọc "Trạng thái lệnh" ở tab Điều Phối Ghép Lệnh — CHỈ 2 chế độ (không còn "Tất cả") */
export type OrderStatusFilter = 'ACTIVE' | 'COMPLETED';

export interface OrderTrip {
  id: string;
  orderId: string;
  vehicleId: string;
  /** Id bản ghi dbo.Order tương ứng LƯỢT ghép này (mỗi lượt = 1 dòng dbo.Order) */
  orderRowId?: number;
  /**
   * true = LƯỢT LỊCH SỬ — bản ghi dbo.Order cũ hơn của cùng cặp (CardId, CommandId),
   * đã bị thay thế bởi một lượt mới hơn ⇒ luôn coi là ĐÃ HOÀN TẤT (lịch sử).
   */
  isHistoricalRound?: boolean;
  /** Số phiếu cân thực tế (dbo.Weighing.SoHD) — ghép theo biển số xe */
  weighTicketNo?: string;
  /** Ngày cân (dbo.Weighing.SumDate) */
  weighDate?: string;
  /** Giờ cân (dbo.Weighing.SumTime) */
  weighTime?: string;
  plateNumber: string;
  driverName: string;
  driverPhone?: string;
  transportCompany?: string;
  step: GateStep;
  // Directional scale measurements:
  firstWeight?: number;        // Gross if Inbound, Tare if Outbound
  secondWeight?: number;       // Tare if Inbound, Gross if Outbound
  netWeight?: number;          // Cargo Net Weight = |Gross - Tare|
  firstWeightTime?: string;
  secondWeightTime?: string;
  completedTime?: string;
  scaleOperator?: string;
  lane?: string;
  notes?: string;
  /** Tên kho chỉ định trên lệnh (dbo.command.NameDepot) */
  commandDepot?: string;
  /** Tiến trình 4 bước chuẩn từ dbo.Weighing + dbo.InOut + dbo.SetInput */
  timeline?: TripTimelineStep[];
  /** Toàn bộ danh sách các lần quét QR vào/ra kho (kiểm soát đúng/nhầm kho qua PathImage4) */
  warehouseScanLogs?: WarehouseScanLog[];
}

export interface DispatchOrder {
  id: string;
  code: string; // e.g. "DSP-1001"
  commandIds: string[];
  vehicleIds: string[];
  relationType: RelationType;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  completedAt?: string;
  notes?: string;
  /**
   * Tổng khối lượng ĐÃ CÂN của lệnh (tổng hàng ròng Net từ dbo.Weighing của các xe
   * đã ghép vào lệnh) — đơn vị Tấn. Dùng cho phần tóm tắt nhóm lệnh.
   */
  weighedTons?: number;
}

export interface ScaleReading {
  currentWeight: number; // Tấn
  isStable: boolean;
  isZero: boolean;
  scaleId: string;
  scaleName: string;
  unit: 'TẤN' | 'KG';
  lastUpdated: string;
}

export interface FilterState {
  searchQuery: string;
  commandType?: string;
  commandStatus?: string;
  vehicleStatus?: string;
  gateStep?: string;
}
