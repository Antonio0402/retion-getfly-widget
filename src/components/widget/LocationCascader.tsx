'use client';

import {
  useGetflyDistrictsQuery,
  useGetflyProvincesQuery,
} from '@/hooks/useGetflyQueries';
import type { GetflyCountry } from '@/types/getfly';

interface LocationCascaderProps {
  countries: GetflyCountry[];
  countryId: string;
  provinceId: string;
  districtId: string;
  onChange: (next: {
    country_id: string;
    province_id: string;
    district_id: string;
  }) => void;
}

export function LocationCascader({
  countries,
  countryId,
  provinceId,
  districtId,
  onChange,
}: LocationCascaderProps) {
  const provincesQuery = useGetflyProvincesQuery(countryId);
  const districtsQuery = useGetflyDistrictsQuery(provinceId);

  const provinces = provincesQuery.data ?? [];
  const districts = districtsQuery.data ?? [];
  const loadingProvinces = provincesQuery.isFetching && provinces.length === 0;
  const loadingDistricts = districtsQuery.isFetching && districts.length === 0;

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Quốc gia
        </label>
        <select
          value={countryId}
          onChange={(e) =>
            onChange({
              country_id: e.target.value,
              province_id: '',
              district_id: '',
            })
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
        >
          <option value="">-- Chọn --</option>
          {countries.map((item) => (
            <option key={item.country_id} value={item.country_id}>
              {item.country_name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Tỉnh / TP
        </label>
        <select
          value={provinceId}
          disabled={!countryId || loadingProvinces}
          onChange={(e) =>
            onChange({
              country_id: countryId,
              province_id: e.target.value,
              district_id: '',
            })
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
        >
          <option value="">
            {loadingProvinces ? 'Đang tải...' : '-- Chọn --'}
          </option>
          {provinces.map((item) => (
            <option key={item.province_id} value={item.province_id}>
              {item.province_name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Quận / Huyện
        </label>
        <select
          value={districtId}
          disabled={!provinceId || loadingDistricts}
          onChange={(e) =>
            onChange({
              country_id: countryId,
              province_id: provinceId,
              district_id: e.target.value,
            })
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
        >
          <option value="">
            {loadingDistricts ? 'Đang tải...' : '-- Chọn --'}
          </option>
          {districts.map((item) => (
            <option key={item.district_id} value={item.district_id}>
              {item.district_name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
