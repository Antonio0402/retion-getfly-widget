'use client';

import {
  useGetflyDistrictsQuery,
  useGetflyProvincesQuery,
} from '@/hooks/useGetflyQueries';
import type { GetflyCountry } from '@/types/getfly';
import { WidgetSelect } from './WidgetSelect';

interface LocationCascaderProps {
  countries: GetflyCountry[];
  countryId: string;
  provinceId: string;
  districtId: string;
  requiredCountry?: boolean;
  highlightMissingCountry?: boolean;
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
  requiredCountry = false,
  highlightMissingCountry = false,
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
          Quốc gia{' '}
          {requiredCountry ? <span className="text-red-500">*</span> : null}
        </label>
        <WidgetSelect
          value={countryId}
          label="Quốc gia"
          placeholder="-- Chọn --"
          required={requiredCountry}
          invalid={highlightMissingCountry && !countryId.trim()}
          options={countries.map((item) => ({
            value: item.country_id,
            label: item.country_name,
          }))}
          onChange={(nextCountryId) =>
            onChange({
              country_id: nextCountryId,
              province_id: '',
              district_id: '',
            })
          }
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Tỉnh / TP
        </label>
        <WidgetSelect
          value={provinceId}
          label="Tỉnh / TP"
          disabled={!countryId || loadingProvinces}
          placeholder={loadingProvinces ? 'Đang tải...' : '-- Chọn --'}
          options={provinces.map((item) => ({
            value: item.province_id,
            label: item.province_name,
          }))}
          onChange={(nextProvinceId) =>
            onChange({
              country_id: countryId,
              province_id: nextProvinceId,
              district_id: '',
            })
          }
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-600">
          Quận / Huyện
        </label>
        <WidgetSelect
          value={districtId}
          label="Quận / Huyện"
          disabled={!provinceId || loadingDistricts}
          placeholder={loadingDistricts ? 'Đang tải...' : '-- Chọn --'}
          options={districts.map((item) => ({
            value: item.district_id,
            label: item.district_name,
          }))}
          onChange={(nextDistrictId) =>
            onChange({
              country_id: countryId,
              province_id: provinceId,
              district_id: nextDistrictId,
            })
          }
        />
      </div>
    </div>
  );
}
