import { XeDuaDon } from '../models/vehicle.model';
import { buildDefaultVehicleAssignments } from './phu-troi-default-assignment';
import { passengerCapacityOf } from './phu-troi-vehicle-packing.service';

describe('Gán xe tự động khi xuất phiếu phụ trội', () => {
  const vehicle = (MaXe: string, LoaiXe: string, BienSoXe: string): XeDuaDon => ({
    MaXe, LoaiXe, BienSoXe, TenTaiXe: `TX ${MaXe}`, SoDienThoaiTaiXe: '0900000000',
  });
  const route = (routeName: string) => ({ routeName, registrations: [{}] });

  it('mỗi tuyến một xe khác nhau, xe 16 chỗ trước, bỏ taxi, xe 45 chỗ và tuyến tự túc', () => {
    const result = buildDefaultVehicleAssignments(
      [route('BH01'), route('TỰ TÚC'), route('HCM01'), route('BH03')],
      [
        vehicle('1', 'Xe taxi 7 chỗ', '60A00001'),
        vehicle('2', 'Xe 45 chỗ', '60B00002'),
        vehicle('3', 'Xe 16 chỗ', '60B00003'),
        vehicle('4', 'Xe 16 chỗ', '60B00004'),
      ]
    );

    expect(result.map(a => [a.routeCode, a.assignedVehicle.licensePlate])).toEqual([
      ['HCM01', '16C - 60B00003'],
      ['BH01', '16C - 60B00004'],
    ]);
  });

  it('tuyến lấy xe quen, xe 29 chỗ chưa dùng thành xe dự bị, không lấy xe 45 chỗ', () => {
    const result = buildDefaultVehicleAssignments(
      [route('HCM01'), route('BH01'), route('BH02')],
      [
        vehicle('1', 'Xe 16 chỗ', '60B04916'),
        vehicle('2', 'Xe 16 chỗ', '60B06121'),
        vehicle('3', 'Xe 16 chỗ', '60F01800'),
        vehicle('4', 'Xe 29 chỗ', '60B00029'),
        vehicle('5', 'Xe 29 chỗ', '51B 32914'),
        vehicle('6', 'Xe 45 chỗ', '60H29416'),
      ]
    );

    expect(result.map(a => [a.routeCode, a.assignedVehicle.licensePlate])).toEqual([
      ['HCM01', '16C - 60F01800'],
      ['BH01', '16C - 60B06121'],
      ['BH02', '16C - 60B04916'],
      ['', '29C - 51B 32914'],
      ['', '29C - 60B00029'],
    ]);
  });

  it('xe 7 chỗ của công ty thành xe dự bị nhỏ, taxi thì không (07/12)', () => {
    const result = buildDefaultVehicleAssignments(
      [route('HCM01'), route('BH01')],
      [
        vehicle('1', 'Xe 16 chỗ', '60B06121'),
        vehicle('2', 'Xe 7 chỗ', '60A34373'),
        vehicle('3', 'Xe taxi 7 chỗ', '60A00001'),
      ]
    );

    expect(result.map(a => [a.routeCode, a.assignedVehicle.licensePlate])).toEqual([
      ['BH01', '16C - 60B06121'],
      ['', '7C - 60A34373'],
    ]);
  });

  it('sức chứa lấy theo loại xe, không bị số trong biển số làm sai', () => {
    expect(passengerCapacityOf('Xe 16 chỗ', '51B 32914')).toBe(15);
    expect(passengerCapacityOf('Xe 7 chỗ', '60A 45678')).toBe(6);
    expect(passengerCapacityOf('', '29C - 60B02263')).toBe(28);
  });
});
