import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { REGIONS } from '@/lib/catalog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

export default function NeighbourhoodPicker({ value, onChange }) {
  const { region = '', district = '', neighbourhood = '' } = value || {};
  const [districts, setDistricts] = useState([]);
  const [areas, setAreas] = useState([]);

  useEffect(() => {
    if (!region) { setDistricts([]); return; }
    (async () => {
      const page = await base44.entities.Neighbourhood.filter({ region }, { limit: 200 });
      const set = [...new Set((page.items || []).map((n) => n.district).filter(Boolean))];
      setDistricts(set);
    })();
  }, [region]);

  useEffect(() => {
    if (!region || !district) { setAreas([]); return; }
    (async () => {
      const page = await base44.entities.Neighbourhood.filter({ region, district }, { limit: 200 });
      setAreas((page.items || []).map((n) => n.name));
    })();
  }, [region, district]);

  const emit = (next) => {
    const merged = { region, district, neighbourhood, ...next };
    const areaLabel = merged.neighbourhood && merged.region ? `${merged.neighbourhood}-${merged.region}` : '';
    onChange({ ...merged, area_label: areaLabel });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div>
        <Label>Region</Label>
        <Select value={region} onValueChange={(v) => emit({ region: v, district: '', neighbourhood: '' })}>
          <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Choose region" /></SelectTrigger>
          <SelectContent>{REGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>District</Label>
        <Select value={district} onValueChange={(v) => emit({ district: v, neighbourhood: '' })} disabled={!districts.length}>
          <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Choose district" /></SelectTrigger>
          <SelectContent>{districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Neighbourhood</Label>
        <Select value={neighbourhood} onValueChange={(v) => emit({ neighbourhood: v })} disabled={!areas.length}>
          <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Choose area" /></SelectTrigger>
          <SelectContent>{areas.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  );
}
