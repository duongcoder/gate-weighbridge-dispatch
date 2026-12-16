import { api } from './api';
import { PhysicalCard, PhysicalCardStatus } from '../types';

export interface BackendCardItem {
  id: number;
  idCard: number;
  gate_Id: number;
  cardNumber: string | number;
  cardNumberFormatted: string;
  cardUid: string;
  plateNumber?: string;
  driverName?: string;
  transportUnit?: string;
  isActive: boolean;
  isInStation?: boolean;
  status: string;
}

export interface CreateCardPayload {
  idCard: number;
  cardNumber: string;
  plateNumber?: string;
  driverName?: string;
  transportUnit?: string;
  isActive?: boolean;
  gate_Id?: number;
}

export interface UpdateCardPayload {
  idCard?: number;
  cardNumber?: string;
  plateNumber?: string;
  driverName?: string;
  transportUnit?: string;
  isActive?: boolean;
}

function normalizeDisplayCardNumber(raw: string | number | undefined, fallbackId: number): string {
  const str = String(raw ?? '').trim();
  if (!str || str.toUpperCase().startsWith('XE-')) {
    return fallbackId > 0 ? String(fallbackId).padStart(3, '0') : '';
  }
  if (str.toUpperCase().startsWith('CARD-')) {
    const rest = str.slice(5).trim();
    const parsed = Number.parseInt(rest, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return String(parsed).padStart(3, '0');
    }
    return rest;
  }
  return str;
}

export function mapBackendCardToFrontend(item: BackendCardItem): PhysicalCard {
  const idCard = item.idCard || item.id;
  const displayNumber = normalizeDisplayCardNumber(
    item.cardNumber || item.cardNumberFormatted || item.cardUid,
    idCard
  );
  const normalizedStatus: PhysicalCardStatus =
    item.status === 'LOCKED'
      ? 'LOCKED'
      : item.status === 'ASSIGNED' || Boolean((item.plateNumber || '').trim())
        ? 'ASSIGNED'
        : 'AVAILABLE';

  return {
    id: item.id || idCard,
    idCard,
    gateId: item.gate_Id || 1041,
    cardNumber: displayNumber,
    cardNumberFormatted: (item.cardNumberFormatted || displayNumber).trim(),
    cardUid: (item.cardUid || displayNumber).trim(),
    plateNumber: (item.plateNumber || '').trim(),
    driverName: (item.driverName || '').trim(),
    transportUnit: (item.transportUnit || '').trim(),
    isActive: item.isActive,
    isInStation: Boolean(item.isInStation),
    status: normalizedStatus,
  };
}

export const cardApi = {
  async getCards(params?: { search?: string; status?: string }): Promise<PhysicalCard[]> {
    const res = await api.get<BackendCardItem[]>('/cards', { params });
    return res.data.map(mapBackendCardToFrontend);
  },

  async createCard(payload: CreateCardPayload): Promise<PhysicalCard> {
    const res = await api.post<BackendCardItem>('/cards', payload);
    return mapBackendCardToFrontend(res.data);
  },

  async updateCard(idCard: number, payload: UpdateCardPayload): Promise<PhysicalCard> {
    const res = await api.put<BackendCardItem>(`/cards/${idCard}`, payload);
    return mapBackendCardToFrontend(res.data);
  },

  async unassignCard(idCard: number): Promise<{ card: PhysicalCard; vehicleId: number; plateNumber: string; message: string }> {
    const res = await api.post<{ card: BackendCardItem; vehicleId: number; plateNumber: string; message: string }>(
      `/cards/${idCard}/unassign`
    );
    return {
      ...res.data,
      card: mapBackendCardToFrontend(res.data.card),
    };
  },

  async updateCardStatus(idCard: number, isActive: boolean): Promise<PhysicalCard> {
    const res = await api.put<BackendCardItem>(`/cards/${idCard}/status`, { isActive });
    return mapBackendCardToFrontend(res.data);
  },

  async deleteCard(idCard: number, keepVehicle = true): Promise<void> {
    await api.delete(`/cards/${idCard}`, { params: { keepVehicle } });
  },
};
