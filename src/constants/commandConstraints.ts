/**
 * Giới hạn độ dài thực tế của các cột chuỗi trong bảng dbo.command (SQL Server QLKhoHang_BA):
 *   - Name (Mã lệnh):         nvarchar(100)
 *   - NameCompany1 (Bên mua): nvarchar(100)
 *   - NameCompany2 (Bên bán): nvarchar(100)
 *   - NameDepot (Kho bãi):    nvarchar(50)
 *   - GoodName (Hàng hóa):    nvarchar(250)
 *   - Impurity (Ghi chú):     nvarchar(20)
 */
export const COMMAND_FIELD_LIMITS = {
  code: 100,
  customer: 100,
  seller: 100,
  depot: 50,
  material: 250,
  notes: 20,
} as const;

export function validateCommandFieldsLength(fields: {
  code?: string;
  customer?: string;
  seller?: string;
  depot?: string;
  material?: string;
  notes?: string;
}): string | null {
  if (fields.code && fields.code.trim().length > COMMAND_FIELD_LIMITS.code) {
    return `Mã lệnh điều động vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.code} ký tự).`;
  }
  if (fields.customer && fields.customer.trim().length > COMMAND_FIELD_LIMITS.customer) {
    return `Tên Bên mua vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.customer} ký tự).`;
  }
  if (fields.seller && fields.seller.trim().length > COMMAND_FIELD_LIMITS.seller) {
    return `Tên Bên bán vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.seller} ký tự).`;
  }
  if (fields.depot && fields.depot.trim().length > COMMAND_FIELD_LIMITS.depot) {
    return `Tên Kho bãi vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.depot} ký tự).`;
  }
  if (fields.material && fields.material.trim().length > COMMAND_FIELD_LIMITS.material) {
    return `Tên Hàng hóa / Vật tư vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.material} ký tự).`;
  }
  if (fields.notes && fields.notes.trim().length > COMMAND_FIELD_LIMITS.notes) {
    return `Ghi chú vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.notes} ký tự).`;
  }
  return null;
}
