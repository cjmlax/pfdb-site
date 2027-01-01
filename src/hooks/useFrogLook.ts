import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTable } from '../api/teable';
import { imageProxyUrlByName } from '../utils/attachments';
import { SPRITE_FIELD, buildFrogLook, type FrogLook } from '../utils/frogArt';

// Returns a function giving what the renderer needs to draw a frog, from its
// base color, secondary color and breed record ids. It gives null until the
// tables load, and for breeds without sprites uploaded.
export function useFrogLook() {
  const { data: breeds } = useQuery({ queryKey: ['table', 'breeds'], queryFn: () => fetchTable('breeds') });
  const { data: bases  } = useQuery({ queryKey: ['table', 'bases'],  queryFn: () => fetchTable('bases')  });
  const { data: secs   } = useQuery({ queryKey: ['table', 'secs'],   queryFn: () => fetchTable('secs')   });

  return useCallback((baseId: string | null, secId: string | null, breedId: string | null): FrogLook | null => {
    const breed = breeds?.find(r => r.id === breedId);
    const base  = bases?.find(r => r.id === baseId);
    const sec   = secs?.find(r => r.id === secId);
    if (!breed || !base || !sec) return null;
    return buildFrogLook(breed.fields, base.fields, sec.fields,
      name => imageProxyUrlByName('breeds', breed.id, SPRITE_FIELD, name));
  }, [breeds, bases, secs]);
}
