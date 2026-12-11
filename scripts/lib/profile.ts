// The site's vocabulary as an Orbcraft content profile, on top of the core one: the attributes the build writes on
// places, people, beings, groups, books, vessels and works, the entity types `being`, `book` and `vessel`, and the event kinds of the
// timeline. Composed with the model profile (placements, quotations) so the pack is validated with a closed registry.
import { coreProfile, createRegistry, type AttributeDefinition, type ContentProfile, type EntityTypeDefinition } from '@dajiaohuang/orbcraft/content'
import { modelProfile } from '@dajiaohuang/orbcraft/content/model'

const core = createRegistry([coreProfile])
const text = (en: string, zh: string): AttributeDefinition => ({ kind: 'string', label: { en, zh } })
const works = text('Stories (ids)', '作品（编号）')
const places = text('Places (ids)', '地点（编号）')
// A core type with the site's attributes added (a later definition with the same id replaces the earlier one).
const extend = (id: string, attributes: Record<string, AttributeDefinition>): EntityTypeDefinition => {
  const base = core.entityTypes.get(id)
  if (!base) throw Error(`core profile has no entity type ${id}`)
  return { ...base, attributes: { ...base.attributes, ...attributes } }
}

export const lovecraftProfile: ContentProfile = {
  id: 'lovecraft-atlas',
  label: { en: 'Early Lovecraft atlas', zh: '早期洛夫克拉夫特图集' },
  entityTypes: [
    extend('place', {
      kind: text('Kind of place', '地点种类'),
      plane: { kind: 'enum', values: ['earth', 'dream'], label: { en: 'Sheet', zh: '图幅' } },
      layer: { kind: 'enum', values: ['real', 'fictional'], label: { en: 'Real or fictional', zh: '真实或虚构' } },
      basis: { kind: 'enum', values: ['stated', 'derived', 'assumed', 'unplaced'], label: { en: 'Position', zh: '位置依据' } },
      works,
    }),
    extend('person', { works, places }),
    extend('group', { works, places }),
    { id: 'book', label: { en: 'Book', zh: '书' }, extends: 'object', attributes: { works, places } },
    { id: 'vessel', label: { en: 'Vessel', zh: '船' }, extends: 'object', attributes: { works, places } },
    extend('work', { venue: text('First published in', '首次发表于'), text: text('Public-domain text', '公有领域文本') }),
    { id: 'being', label: { en: 'Being', zh: '存在' }, attributes: { works, places } },
  ],
  eventKinds: [
    { id: 'origin', label: { en: 'Origin', zh: '起源' } },
    { id: 'birth', label: { en: 'Birth', zh: '出生' } },
    { id: 'trial', label: { en: 'Trial', zh: '审判' } },
    { id: 'impact', label: { en: 'Impact', zh: '撞击' } },
    { id: 'raid', label: { en: 'Raid', zh: '突袭' } },
    { id: 'voyage', label: { en: 'Voyage', zh: '航行' } },
  ],
}

export const registry = createRegistry([coreProfile, modelProfile, lovecraftProfile])
