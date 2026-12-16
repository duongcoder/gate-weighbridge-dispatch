import { api } from './api';
import { VehicleCard, VehicleStatus } from '../types';

export interface BackendVehicleItem {
  id: string;
  idCard: number;
  gate_Id: number;
  cardNo: string;
  hasPhysicalCard?: boolean;
  cardNumberFormatted?: string | null;
  cardUid?: string | null;
  plateNumber: string;
  trailerPlate?: string;
  driverName: string;
  driverPhone?: string;
  transportCompany: string;
  defaultTareWeight: number;
  status: string;
  statusCode?: boolean;
  lastActiveAt?: string;
}

export interface CreateVehiclePayload {
  plateNumber: string;
  trailerPlate?: string;
  driverName?: string;
  driverPhone?: string;
  transportCompany?: string;
  cardNo?: string;
  defaultTareWeight?: number;
  status?: string;
  statusCode?: boolean;
  gate_Id?: number;
}

function normalizePhysicalCardNo(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.toUpperCase().startsWith('CARD-')) {
    const rest = trimmed.slice(5).trim();
    const parsed = Number.parseInt(rest, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return String(parsed).padStart(3, '0');
    }
    return rest;
  }
  return trimmed;
}

export function mapBackendVehicleToFrontend(item: BackendVehicleItem): VehicleCard {
  const trimmedCardNo = (item.cardNo || '').trim();
  const hasPhysicalCard =
    item.hasPhysicalCard !== undefined
      ? item.hasPhysicalCard
      : Boolean(trimmedCardNo) && !trimmedCardNo.toUpperCase().startsWith('XE-');
  const cardNumberFormatted =
    item.cardNumberFormatted ||
    (hasPhysicalCard && trimmedCardNo ? normalizePhysicalCardNo(trimmedCardNo) : undefined);

  return {
    id: item.idCard ? item.idCard.toString() : item.id,
    idCard: item.idCard,
    cardNo: trimmedCardNo || `XE-${item.plateNumber.replace(/[^A-Z0-9]/gi, '')}`,
    hasPhysicalCard,
    cardNumberFormatted,
    cardUid: item.cardUid || (hasPhysicalCard ? trimmedCardNo : undefined),
    plateNumber: item.plateNumber,
    trailerPlate: item.trailerPlate || undefined,
    driverName: item.driverName || 'Tài xế vãng lai',
    driverPhone: item.driverPhone || '098-XXX-XXXX',
    transportCompany: item.transportCompany || 'Đội xe nội bộ',
    defaultTareWeight: item.defaultTareWeight || 14500,
    status: (item.status as VehicleStatus) || (item.statusCode ? 'Rảnh (Idle)' : 'Đang trong trạm (In-Station)'),
    lastActiveAt: item.lastActiveAt || new Date().toISOString(),
  };
}

export const vehicleApi = {
  async getVehicles(params?: { search?: string; status?: string }): Promise<VehicleCard[]> {
    const res = await api.get<BackendVehicleItem[]>('/vehicles', { params });
    return res.data.map(mapBackendVehicleToFrontend);
  },

  async getVehicleById(idCard: number | string): Promise<VehicleCard> {
    const res = await api.get<BackendVehicleItem>(`/vehicles/${idCard}`);
    return mapBackendVehicleToFrontend(res.data);
  },

  async createVehicle(veh: Partial<VehicleCard>): Promise<VehicleCard> {
    const payload: CreateVehiclePayload = {
      plateNumber: veh.plateNumber || '',
      trailerPlate: veh.trailerPlate,
      driverName: veh.driverName,
      driverPhone: veh.driverPhone,
      transportCompany: veh.transportCompany,
      cardNo: veh.cardNo,
      defaultTareWeight: veh.defaultTareWeight,
      status: veh.status,
    };
    const res = await api.post<BackendVehicleItem>('/vehicles', payload);
    return mapBackendVehicleToFrontend(res.data);
  },

  async updateVehicle(idCard: number | string, updates: Partial<VehicleCard>): Promise<VehicleCard> {
    const payload: Partial<CreateVehiclePayload> = {
      plateNumber: updates.plateNumber,
      trailerPlate: updates.trailerPlate,
      driverName: updates.driverName,
      driverPhone: updates.driverPhone,
      transportCompany: updates.transportCompany,
      cardNo: updates.cardNo,
      defaultTareWeight: updates.defaultTareWeight,
      status: updates.status,
    };
    const res = await api.put<BackendVehicleItem>(`/vehicles/${idCard}`, payload);
    return mapBackendVehicleToFrontend(res.data);
  },

  async updateVehicleStatus(idCard: number | string, status: VehicleStatus): Promise<VehicleCard> {
    const res = await api.put<BackendVehicleItem>(`/vehicles/${idCard}/status`, { status });
    return mapBackendVehicleToFrontend(res.data);
  },

  async deleteVehicle(idCard: number | string): Promise<void> {
    await api.delete(`/vehicles/${idCard}`);
  },
};

