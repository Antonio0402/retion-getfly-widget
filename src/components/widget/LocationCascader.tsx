'use client';

import { useEffect, useState } from 'react';
import type {
  GetflyCountry,
  GetflyDistrict,
  GetflyProvince,
} from '@/types/getfly';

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
  const [provinces, setProvinces] = useState<GetflyProvince[]>([]);
  const [districts, setDistricts] = useState<GetflyDistrict[]>([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  useEffect(() => {
    if (!countryId) {
      setProvinces([]);
      return;
    }

    let cancelled = false;
    setLoadingProvinces(true);
    fetch(`/api/getfly/locations?country_id=${encodeURIComponent(countryId)}`)
      .then((res) => res.json())
      .then((data: { ok: boolean; items?: GetflyProvince[] }) => {
        if (!cancelled && data.ok && Array.isArray(data.items)) {
          setProvinces(data.items);
        }
      })
      .catch(() => {
        if (!cancelled) setProvinces([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProvinces(false);
      });

    return () => {
      cancelled = true;
    };
  }, [countryId]);

  useEffect(() => {
    if (!provinceId) {
      setDistricts([]);
      return;
    }

    let cancelled = false;
    setLoadingDistricts(true);
    fetch(`/api/getfly/locations?province_id=${encodeURIComponent(provinceId)}`)
      .then((res) => res.json())
      .then((data: { ok: boolean; items?: GetflyDistrict[] }) => {
        if (!cancelled && data.ok && Array.isArray(data.items)) {
          setDistricts(data.items);
        }
      })
      .catch(() => {
        if (!cancelled) setDistricts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDistricts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [provinceId]);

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
