"""Generate IELTS Studio's vocabulary and two-letter dictionary shards.

From the project root: python3 scripts/lexicon.py ../ecdict.csv ../ecdict-license.txt
Original sources: https://raw.githubusercontent.com/skywind3000/ECDICT/master/{ecdict.csv,LICENSE}
This is an independent selection, not an official test syllabus.
"""
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DICT = ROOT / "public" / "dict"
DICT.mkdir(exist_ok=True)
SOURCE = Path(sys.argv[1])
LICENSE = Path(sys.argv[2]).read_text(encoding="utf8")
assert "MIT License" in LICENSE and "Copyright (c)" in LICENSE
EXTRA = ROOT / "scripts" / "lexicon.tsv"
TAGS = ROOT / "scripts" / "lexicon-topics.txt"

def dump(path, data):
    path.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False), encoding="utf8")

def zh(raw):
    parts = []
    for part in raw.replace("\r", "").split(r"\n"):
        if part.startswith("[") and parts: continue
        part = re.sub(r'^\[(网络|经|法|计|化|医)\]\s*', '', part).strip()
        if not re.search('[一-龥]', part) or len(part)>100: continue
        part = re.split(r'(?<=\))\s*\[', part)[0]
        part = part.replace(', ', '，').replace(',', '，').replace('; ', '；').replace('...', '…')
        part = re.sub(r'^[a]\. ', 'adj. ', part).replace('ad. ', 'adv. ')
        part = re.sub(r'\b(v[ti]|v|n|adj|adv)\.(?=[一-龥])', r'\1. ', part)
        if len(part)>20 and '(' not in part and '（' not in part:
            search = re.split(r'[，；]', part)
            if len(search)>3: part = '，'.join(search[:3])
        if re.search("[一-龥]", part) and part not in parts: parts.append(part)
        if len(parts) >= 2: break
    return '；'.join(parts)

def ipa(raw):
    return raw.strip().translate(str.maketrans({"ә":"ə", "'":"ˈ", ".":"ˌ", ":":"ː"}))

sample={}
overrides={}
for line in EXTRA.read_text(encoding="utf8").splitlines():
    if not line or line.startswith('#'): continue
    term, meaning, *fields=line.split('|')
    overrides[term]=meaning
    if fields:
        assert len(fields)==5, line
        collocation, example, translation, synonym, topic=fields
        assert re.search(r'\b'+re.escape(term)+r'\b', example, flags=re.I), line
        sample[term]=dict(collocation=collocation, example=example, translation=translation, synonym=synonym, topic=topic)
topics = {}
for line in TAGS.read_text(encoding='utf8').splitlines():
    if not line or line.startswith('#'):continue
    label, terms = line.split(':')
    for w in terms.split(): topics[w] = label
# This 3,000-entry sequence is frozen to keep progress stable across dictionary
# updates. We selected IELTS-tagged words, Oxford / TOEFL overlap and common
# topic vocabulary, using the geometric mean of nonzero BNC and contemporary
# ranks (an individual rank when one is unavailable). The opening set introduces
# ten useful academic words in context. Six hundred words make up each level.
assert len(topics) == 3000
entries={}
variants={}
phrases={}
for row in csv.DictReader(SOURCE.open(encoding='utf-8-sig',newline='')):
    w=row['word']
    if not re.fullmatch(r"[a-z]+(?:[-' ][a-z]+){0,4}", w): continue
    b, f = int(row['bnc']), int(row['frq'])
    tags=row['tag'].split()
    base = re.search(r'(?:^|/)0:([a-z]+)',row['exchange'])
    common=tags or b or f or row['oxford'] or row['collins']
    phrase=' ' in w
    if not common and not phrase and not base and w not in overrides and w not in topics: continue
    if not common and phrase and (row['translation'].startswith('[') or len(w)>35):continue
    meaning=overrides.get(w) or zh(row['translation'])
    if not meaning:continue
    entry={'zh':meaning}
    if row['phonetic']: entry['phonetic']=ipa(row['phonetic'])
    if not common and phrase:
        phrases[w]=entry
        continue
    if base and (not common or re.fullmatch(r'[a-z]+\s*的.*', meaning)):
        variants[w]=(base[1],entry)
        continue
    entries[w]=entry
for w,(root,entry) in variants.items():
    if root not in entries:
        entries[w]=entry
        continue
    if re.search(r"的(过去|复数|现在|单数|比较|第三|最高)|\b[a-z]+的",entry['zh']) or len(entry['zh'])>40:
        entry['zh']=f"{root} 的变形 · "+entries[root]['zh']
    entries[w]=entry
prefixes = set("""be in at by make for with to of as over up on have give take get under out into above
set come off run look from keep go bring put break do pay turn stand work hold play all cut due fall live
carry lay right so not pass point build let call try meet find leave watch how such even stop no act
depend along around move""".split())
suffixes = set('in to up of at on with upon over into by down off from for out as away through about'.split())
for w,entry in phrases.items():
    parts=w.split()
    if all(v in entries for v in parts) and (parts[0] in prefixes or parts[-1] in suffixes):
        entries[w]=entry
for w,z in overrides.items():entries.setdefault(w,{})['zh']=z
for w,pronunciation in {
    'research':'rɪˈsɜːtʃ', 'benefit':'ˈbenɪfɪt', 'increase':'ɪnˈkriːs', 'approach':'əˈprəʊtʃ',
    'evidence':'ˈevɪdəns', 'reduce':'rɪˈdjuːs', 'community':'kəˈmjuːnəti', 'address':'əˈdres',
    'impact':'ˈɪmpækt', 'require':'rɪˈkwaɪə', 'analysis':'əˈnæləsɪs', 'substantial':'səbˈstænʃəl',
    'sustainable':'səˈsteɪnəbl','sustainability':'səˌsteɪnəˈbɪləti','mitigate':'ˈmɪtɪɡeɪt',
    'inevitable':'ɪnˈevɪtəbl','consequence':'ˈkɒnsɪkwəns', 'contribute':'kənˈtrɪbjuːt',
    'contribute to':'kənˈtrɪbjuːt tə', 'in terms of':'ɪn ˈtɜːmz əv', 'resilience':'rɪˈzɪliəns',
    'environment':'ɪnˈvaɪrənmənt','university':'ˌjuːnɪˈvɜːsəti','education':'ˌedʒʊˈkeɪʃən',
    'world':'wɜːld', 'hello':'həˈləʊ', 'apple':'ˈæpl', 'i':'aɪ','a':'ə', 'ielts':'ˈaɪelts'
}.items():entries[w]['phonetic']=pronunciation
shards=defaultdict(dict)
for w,v in sorted(entries.items()):
    shard=re.sub('[^a-z]','',w)[:2].ljust(2,'_')
    shards[shard][w]=v
for name,values in shards.items(): dump(DICT/f"{name}.json",values)
selection=list(topics)
assert set(sample) <= set(selection)
result=[]
for i,w in enumerate(selection):
    item={'id':w,'word':w,**entries[w],'level':i//600+1,'topic':topics.get(w,'通用词汇'),**sample.get(w,{})}
    result.append(item)
assert all(i.get('phonetic') and i['zh'] and i['id']==i['word'] for i in result)
dump(ROOT/'src'/'words.json',result)
(ROOT/'public'/'lexicon-license.txt').write_text('IELTS Studio · 英汉词典数据来源\nECDICT — https://github.com/skywind3000/ECDICT\n选取词条及词频，简化部分释义和音标，补充学术语境释义、搭配与原创例句。\n以上分级为本站自定，并非考试机构发布的官方词表。\nSource SHA-256: '+hashlib.sha256(SOURCE.read_bytes()).hexdigest()+'\n\n'+LICENSE, encoding='utf8')
print('Entries',len(entries),'phrases',sum(' ' in w for w in entries),'variants',sum('变形' in e['zh'] for e in entries.values()),'files',len(shards))
print('System',len(result), 'examples', len(sample), 'topics',Counter(r['topic'] for r in result))
