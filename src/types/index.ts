export type CommandType = 'Nhập hàng' | 'Xuất hàng' | 'Vận chuyển nội bộ' | 'Cân dịch vụ';

export type CommandStatus = 'Không kích hoạt' | 'Đang chạy' | 'Hoàn thành';

export interface Command {
  id: string;
  code: string;
  type: CommandType;
  customer: string;
  seller?: string;
  depot?: string;
  material: string;
  targetWeight: number; // in kg
  completedWeight: number; // in kg
  status: CommandStatus;
  notes?: string;
  createdAt: string;
}

export type VehicleStatus = 'Rảnh (Idle)' | 'Đang trong trạm (In-Station)' | 'Tạm khóa (Blocked)';

export interface VehicleCard {
  id: string;
  idCard?: number;
  cardNo: string; // e.g. "XE-29H12345" or RFID UID
  hasPhysicalCard?: boolean;
  cardNumberFormatted?: string; // e.g. "001"
  cardUid?: string;
  plateNumber: string; // e.g. "29H-123.45"
  trailerPlate?: string; // legacy compatibility only (not displayed in UI)
  driverName: string;
  driverPhone: string;
  transportCompany: string;
  defaultTareWeight: number; // in Metric Tons
  status: VehicleStatus;
  activeTripId?: string;
  lastActiveAt?: string;
}

export type PhysicalCardStatus = 'ASSIGNED' | 'AVAILABLE' | 'LOCKED';

export interface PhysicalCard {
  id: number;
  idCard: number;              // dbo.Card.IdCard (ID Thẻ)
  gateId: number;
  cardNumber: string;          // dbo.Card.Number (Số Thẻ in trên thẻ, VD: "001")
  cardNumberFormatted: string; // Alias hiển thị thống nhất ("001")
  cardUid: string;             // Giá trị gốc cột dbo.Card.Number
  plateNumber: string;         // dbo.Card.BSX
  driverName: string;          // dbo.Card.NameUser
  transportUnit: string;       // dbo.Card.SortCar
  isActive: boolean;
  isInStation: boolean;
  status: PhysicalCardStatus;
}

export type GateStep = 
  | 'GATE_IN'           // Chờ vào cổng / Check-in
  | 'SCALE_1'           // Cân lần 1 (Gross nếu Nhập, Tare nếu Xuất)
  | 'LOADING_UNLOADING' // Đang bốc dỡ hàng tại kho bãi
  | 'SCALE_2'           // Cân lần 2 (Tare nếu Nhập, Gross nếu Xuất)
  | 'GATE_OUT'          // Kiểm tra cổng ra / In phiếu
  | 'COMPLETED';        // Hoàn tất

export type TripStepCode =
  | 'TARE_WEIGH'
  | 'KHO'
  | 'GROSS_WEIGH'
  | 'CONG_BAO_VE'
  | 'CANG';

export type CheckpointCode = 'KHO' | 'CONG_BAO_VE' | 'CANG';

export type TripStepStatus = 'COMPLETED' | 'ERROR' | 'CORRECTED' | 'CURRENT' | 'PENDING';

export interface TripTimelineImage {
  key: string;
  label: string;
  path: string;
}

export interface WarehouseScanLog {
  inOutId: number;
  direction: 'KHO' | 'CONG_BAO_VE' | 'CANG' | 'WAREHOUSE_IN' | 'WAREHOUSE_OUT' | 'WAREHOUSE' | string;
  checkpointCode?: CheckpointCode | string;
  checkpointLabel?: string;
  readerId?: number;
  warehouseName: string;
  expectedWarehouseName?: string;
  scanTime?: string;
  plate?: string;
  ticketNo?: string;
  rawFlag?: string;
  isValid?: boolean | null;
  note?: string;
  errorMessage?: string;
  confirmedBy?: string;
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
  errorMessage?: string;
  confirmedBy?: string;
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
  /** Thông tin dự phòng từ phiếu cân khi chưa gắn lệnh điều động */
  material?: string;
  buyer?: string;
  seller?: string;
  operationType?: string;
  /** Tiến trình 5 bước chuẩn từ dbo.Weighing + dbo.InOut + dbo.SetInput */
  timeline?: TripTimelineStep[];
  /** Toàn bộ danh sách các lần quét QR / thẻ tại 3 điểm kiểm soát (Kho, Cổng (Bảo vệ), Cảng) */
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
