import { api } from './api';

export interface BackendOrderItem {
  id: number;
  gate_Id: number;
  commandId: number;
  commandName?: string;
  goodName?: string;
  customer?: string;
  commandDepot?: string;
  idCard: number;
  bsx?: string;
  bsContainer?: string;
  nameUser?: string;
  sortCar?: string;
  /** Trạng thái lệnh trong dbo.command: 0 = Không kích hoạt, 1 = Đang chạy, 2 = Hoàn thành */
  commandStatus?: number;
  /**
   * Trạng thái THỰC TẾ của phương tiện trong dbo.Card:
   *   true  = Rảnh (Sẵn sàng) — xe đã rời trạm ⇒ chuyến đã HOÀN TẤT
   *   false = Đang trong trạm (In-Station) — xe đang vận hành
   */
  cardStatus?: boolean;
  /** true = lượt lịch sử / đã bị thay thế bởi lượt hoặc lệnh mới hơn */
  isHistoricalRound?: boolean;

  // ===== DỮ LIỆU CÂN THỰC TẾ ghép từ dbo.Weighing theo BIỂN SỐ XE — đơn vị TẤN =====
  /** Lần cân #1 (dbo.Weighing.Mass) */
  firstWeigh?: number;
  /** Lần cân #2 (dbo.Weighing.Tare) */
  secondWeigh?: number;
  /** Hàng ròng (dbo.Weighing.Net; dự phòng |Mass - Tare|) */
  netWeight?: number;
  /** Số phiếu cân (dbo.Weighing.SoHD) */
  weighTicketNo?: string;
  weighDate?: string;
  weighTime?: string;
  /** Tổng khối lượng đã cân của lệnh (tổng Net các phiếu thuộc lệnh) */
  commandWeighedTons?: number;
  /** Nhãn trạng thái tương ứng (đồng bộ với tab Quản Lý Lệnh) */
  commandStatusText?: string;
  /** Tiến trình 5 bước của từng lượt xe */
  steps?: BackendOrderStepItem[];
  /** Danh sách lịch sử quét QR / thẻ tại 3 điểm kiểm soát (Kho, Cổng (Bảo vệ), Cảng) */
  warehouseScanLogs?: BackendWarehouseScanLogItem[];
}

export interface BackendWarehouseScanLogItem {
  inOutId: number;
  direction: string;
  checkpointCode?: string;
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
  confirmedBy?: string;
}

export interface CheckpointScanPayload {
  ticketNo?: string;
  plate?: string;
  checkpointCode: 'KHO' | 'CONG_BAO_VE' | 'CANG';
  isValid?: boolean;
  scanTime?: string;
  idInput?: number;
  note?: string;
  confirmedBy?: string;
}

export interface BackendOrderStepImageItem {
  key: string;
  label: string;
  path: string;
}

export interface BackendOrderStepItem {
  stepCode: 'TARE_WEIGH' | 'KHO' | 'GROSS_WEIGH' | 'CONG_BAO_VE' | 'CANG';
  stepNumber: number;
  label: string;
  status: 'COMPLETED' | 'ERROR' | 'CORRECTED' | 'CURRENT' | 'PENDING';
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
  imageItems?: BackendOrderStepImageItem[];
}

/** Payload hoàn tất lệnh điều phối (POST /api/orders/complete-order) */
export interface CompleteOrderPayload {
  commandIds: number[];
  cardIds?: number[];
  releaseVehicles?: boolean;
  cleanupOrderRows?: boolean;
  gateId?: number;
}

export interface CompleteOrderResult {
  success: boolean;
  completedCommands: number;
  releasedCards: number;
  removedOrderRows: number;
  message: string;
}

export interface AttachPayload {
  cardId: number;
  commandId: number;
  gateId?: number;
}

export interface DetachPayload {
  cardId: number;
  commandId: number;
  /** Id bản ghi dbo.Order của LƯỢT cần tách (giữ nguyên các lượt lịch sử khác của cùng cặp) */
  orderId?: number;
}

export interface BatchDispatchPayload {
  commandIds: number[];
  vehicleIds: number[];
  notes?: string;
  gateId?: number;
}

export interface UpdateDispatchOrderPayload {
  commandId: number;
  code?: string;
  customer?: string;
  seller?: string;
  depot?: string;
  material?: string;
  type?: string;
  sort_weigh?: number;
  targetWeight?: number;
  notes?: string;
  addCardIds: number[];
  removeCardIds: number[];
  gateId?: number;
}

export interface UpdateDispatchOrderResult {
  success: boolean;
  commandId: number;
  code?: string;
  unit?: number;
  addedCount: number;
  removedCount: number;
  releasedCards: number;
  message?: string;
}

export const orderApi = {
  async getOrders(params?: { commandId?: number; cardId?: number }): Promise<BackendOrderItem[]> {
    const res = await api.get<BackendOrderItem[]>('/orders', { params });
    return res.data;
  },

  async attachVehicle(data: AttachPayload): Promise<{ success: boolean; id: number }> {
    const res = await api.post<{ success: boolean; id: number }>('/orders/attach', data);
    return res.data;
  },

  async detachVehicle(data: DetachPayload): Promise<{ success: boolean; message: string }> {
    const res = await api.post<{ success: boolean; message: string }>('/orders/detach', data);
    return res.data;
  },

  async batchDispatch(data: BatchDispatchPayload): Promise<{ success: boolean; createdCount: number }> {
    const res = await api.post<{ success: boolean; createdCount: number }>('/orders/batch', data);
    return res.data;
  },

  async updateOrder(commandId: number, data: UpdateDispatchOrderPayload): Promise<UpdateDispatchOrderResult> {
    const res = await api.put<UpdateDispatchOrderResult>(`/orders/${commandId}`, data);
    return res.data;
  },

  // HOÀN TẤT LỆNH ĐIỀU PHỐI (nút "Hoàn tất lệnh"): Backend đồng bộ dbo.command.Status = 2 + Unit = 1
  // và giải phóng xe dbo.Card.Status = true — tất cả trong MỘT transaction.
  async completeOrder(data: CompleteOrderPayload): Promise<CompleteOrderResult> {
    const res = await api.post<CompleteOrderResult>('/orders/complete-order', data);
    return res.data;
  },

  async deleteOrder(id: number): Promise<{ success: boolean }> {
    const res = await api.delete<{ success: boolean }>(`/orders/${id}`);
    return res.data;
  },

  // Hoàn tất chuyến: giải phóng xe về trạng thái Rảnh (persist lên backend).
  // Hỗ trợ xe vãng lai: gửi kèm biển số (licensePlate) làm DỰ PHÒNG khi CardId không khớp dbo.Card.
  async completeVehicle(
    cardId: number,
    licensePlate?: string,
    gateId?: number,
  ): Promise<{ success: boolean; cardId: number; licensePlate?: string; status: string; message: string }> {
    const res = await api.post<{ success: boolean; cardId: number; licensePlate?: string; status: string; message: string }>(
      '/orders/complete-vehicle',
      { cardId, licensePlate, gateId },
    );
    return res.data;
  },

  async getCheckpointScans(params: { ticketNo?: string; plate?: string }): Promise<BackendWarehouseScanLogItem[]> {
    const res = await api.get<BackendWarehouseScanLogItem[]>('/orders/checkpoints', { params });
    return res.data;
  },

  async recordCheckpointScan(data: CheckpointScanPayload): Promise<BackendWarehouseScanLogItem> {
    const res = await api.post<BackendWarehouseScanLogItem>('/orders/checkpoints/scan', data);
    return res.data;
  },
};

