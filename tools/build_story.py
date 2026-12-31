#!/usr/bin/env python3
"""Build and check one story for the HSK Immersive Stories website.

    python3 tools/build_story.py my-story.txt [--site PATH_TO_REPO] [-v]   (-v lists the automatic meanings)

Reads a story in the simple text format below, adds pinyin and meanings, checks every
word against the official HSK 3.0 list (November 2025), then writes
<level folder>/<FILE> and puts its line first in <level folder>/index.js.
It writes nothing if a word is above level, or has no pinyin or meaning.

STORY FORMAT (see example-hsk1.txt)
    LEVEL: 3
    FILE: the-old-map.js
    TITLE: 中文书名 (English Title)
    DESC: One or two English sentences without spoilers.
    NAME: 小雨 = Xiǎo yǔ | Xiaoyu (a name)
    WORD: 站 = to stand                 meaning used for this word in the whole story
    WORD: 译 = yì | to translate        pinyin and meaning
    ALLOW: 沙漠                          new word above the level, on purpose
    # 第一章：早饭 | Dì yī zhāng: Zǎo fàn | Chapter 1: Breakfast
    FOCUS: 地图 停 帽子                  words this chapter teaches (8-10 in a book chapter)
    小雨 起床 了。|Xiaoyu gets up.       words separated by spaces | English
    +他 很 累。|He was tired.             + at the start: same paragraph as the line before
    他 站{station} 在 ...|...            {meaning} or {pinyin|meaning} for one place only
"""
import csv,json,os,re,subprocess,sys
from collections import defaultdict,OrderedDict
CACHE=os.path.expanduser('~/.cache/hsk-lists')
def get(repo):
    d=os.path.join(CACHE,repo.split('/')[1])
    if not os.path.isdir(d):
        os.makedirs(CACHE,exist_ok=True)
        subprocess.run(['git','clone','-q','--depth','1',f'https://github.com/{repo}.git',d],check=True)
    return d
W=get('itsyujay/hsk3-vocabulary');A=get('aixwork/hsk-3.0-word-list')
B=json.load(open(W+'/dist/hsk3_words.json',encoding='utf-8'));B=B if isinstance(B,list) else B['words']
def lev(l): return 7 if str(l).startswith('7') else int(l)
T={'a':'āáǎà','e':'ēéěè','i':'īíǐì','o':'ōóǒò','u':'ūúǔù','ü':'ǖǘǚǜ'}
def mark(s):
    m=re.match(r"([A-Za-züÜ:]+?)(\d)(r?)$",s)
    if not m: return s
    b,t,r=m.groups();b=b.replace('v','ü').replace('u:','ü');t=int(t)
    if t in(0,5):return b+r
    for v in 'ae':
        if v in b:return b.replace(v,T[v][t-1],1)+r
    if 'ou' in b:return b.replace('o',T['o'][t-1],1)+r
    for i in range(len(b)-1,-1,-1):
        if b[i] in T:return b[:i]+T[b[i]][t-1]+b[i+1:]+r
    return b+r
def py(num):
    num=re.sub(r"[’'\s\-·]",'',num.split('/')[0].split('|')[0])
    return ' '.join(mark(x) for x in re.findall(r"[A-Za-züÜ:]+?\dr?(?![a-z]*[aeiouü])|[A-Za-züÜ:]+?\d",num))
E=defaultdict(list)
for x in B:
    for h in {x['hanzi'],*[v for v in x['variants'] if isinstance(v,str)]}:
        E[h].append((lev(x['level']),py(x['pinyin_numbered']),x['en'],x['pinyin']))
for k in E:E[k].sort(key=lambda t:t[0])
CH={}
for c in csv.DictReader(open(A+'/syllabus/hsk30-characters.csv',encoding='utf-8-sig')):
    if c['kind']=='read': CH[c['char']]=min(CH.get(c['char'],99),lev(c['level']))
# Short meanings and fixed pinyin for the most common words
F={"话":("huà","words"),"爸":("bà","Dad"),"秒钟":("miǎo zhōng","second (of time)"),"点儿":("diǎnr","a little"),"杯":("bēi","cup of"),"中国":("Zhōng guó","China"),"中文":("Zhōng wén","Chinese (language)"),"汉字":("Hàn zì","Chinese character"),"点":("diǎn","o’clock"),"车":("chē","car; bus"),"笑":("xiào","to smile; to laugh"),"师傅":("shī fu","master craftsman"),"进行":("jìn xíng","to go on; to be in progress"),"这个":("zhè ge","this (one)"),"的":("de","(links a description or owner to a noun)"),"了":("le","(completed action or change)"),"得":("de","(links a verb to its result)"),"地":("de","(makes an adverb)"),"着":("zhe","(continuing state)"),"过":("guo","(past experience)"),
"还":("hái","also; still"),"只":("zhǐ","only"),"长":("cháng","long"),"吗":("ma","(makes a yes/no question)"),"吧":("ba","(suggestion or guess)"),"呢":("ne","(question or softening particle)"),"啊":("a","(softening particle)"),"个":("gè","(general measure word)"),"是":("shì","to be"),"不":("bù","not"),"没":("méi","not; haven’t"),"和":("hé","and; with"),"跟":("gēn","with"),"一":("yī","one; a"),"第一":("dì yī","first"),"第二":("dì èr","second"),"第三":("dì sān","third"),"第六":("dì liù","sixth"),"第十":("dì shí","tenth"),"第十一":("dì shí yī","eleventh"),"十一":("shí yī","eleven"),"十二":("shí èr","twelve"),"十五":("shí wǔ","fifteen"),"三十":("sān shí","thirty"),"七十":("qī shí","seventy"),"六十":("liù shí","sixty"),"五十五":("wǔ shí wǔ","fifty-five"),
"他":("tā","he; him"),"她":("tā","she; her"),"它":("tā","it"),"都":("dōu","all; both"),"也":("yě","also"),"好":("hǎo","good; OK"),"要":("yào","to want; to need to; will"),"会":("huì","can; will"),"能":("néng","can; to be able to"),"有":("yǒu","to have; there is"),"没有":("méi yǒu","not have; there isn’t"),"看":("kàn","to look; to see"),"说":("shuō","to say"),"去":("qù","to go"),"到":("dào","to; to arrive"),"家":("jiā","home"),"人":("rén","person; people"),"在":("zài","at; in"),"里":("lǐ","in; inside"),"上":("shàng","on"),"下":("xià","down"),"起":("qǐ","up"),"就":("jiù","then; just"),"再":("zài","again"),"让":("ràng","to let; to make"),"给":("gěi","to give; to"),"对":("duì","to; right"),"天":("tiān","day"),"日":("rì","day"),"时":("shí","time; when"),"多":("duō","many; much; more than"),"少":("shǎo","few; little"),"做":("zuò","to do; to make"),"完":("wán","to finish"),"见面":("jiàn miàn","to meet"),"来":("lái","to come"),"起来":("qǐ lái","(up); (when you…)"),"下来":("xià lái","down"),"过来":("guò lái","to come over"),"过去":("guò qù","to go over; to pass"),"进来":("jìn lái","to come in"),"出来":("chū lái","to come out"),"回来":("huí lái","to come back"),"新":("xīn","new"),"真":("zhēn","really"),"太":("tài","too"),"别":("bié","don’t"),"为什么":("wèi shén me","why"),"什么":("shén me","what"),"怎么":("zěn me","how"),"几":("jǐ","how many; a few"),"半天":("bàn tiān","a long while"),"以后":("yǐ hòu","after; later"),"那":("nà","that"),"这":("zhè","this"),"每":("měi","every"),"字":("zì","character; written word"),"外语":("wài yǔ","foreign language"),"一直":("yì zhí","always; all along"),"为":("wèi","for"),"行":("xíng","OK; will do"),"差":("chà","to fall short"),"干":("gān","dry"),"一样":("yí yàng","the same"),"一起":("yì qǐ","together"),"一点儿":("yì diǎnr","a little"),"一会儿":("yí huìr","a little while"),"一生":("yì shēng","one’s whole life"),"一向":("yí xiàng","always; all along"),"一时":("yì shí","for a moment")}
PUN='，。！？：；、“”‘’…—（）'
def toks(s):
    out=[]
    for m in re.finditer(r"([%s])|([^\s{}%s]+)(\{[^}]*\})?"%(PUN,PUN),s):
        if m.group(1): out.append((m.group(1),None))
        else: out.append((m.group(2),m.group(3)[1:-1] if m.group(3) else None))
    # join …… 
    r=[]
    for t in out:
        if r and t[0]=='…' and r[-1][0]=='…': r[-1]=('……',None)
        else:r.append(t)
    return r
def decomp(w,L):
    n=len(w);best={0:[]}
    for i in range(n):
        if i not in best:continue
        for j in range(n,i,-1):
            p=w[i:j]
            if p!=w and p in E and E[p][0][0]<=L and (j not in best or len(best[j])>len(best[i])+1):best[j]=best[i]+[p]
    return best.get(n)
def resolve(w,inl,b):
    L=b['level'];n=b['names'].get(w)
    p=g=None
    if inl: 
        if '|' in inl: p,g=inl.split('|')
        else: g=inl
    if n: return n[0],g or n[1],'name'
    bg=b['gloss'].get(w)
    if bg and not g: 
        if isinstance(bg,tuple): p=p or bg[0];g=bg[1]
        else: g=bg
    elif isinstance(bg,tuple) and not p:p=bg[0]
    if w in F: p=p or F[w][0];g=g or F[w][1]
    ent=E.get(w,[])
    if not p and ent:
        ps={e[1] for e in ent}
        if len(ps)>1: warn.add(('POLY',L,w,tuple(ps)))
        p=ent[0][1]
    if not g and ent: g=re.split(r';',ent[0][2])[0].strip();auto[(L,w)]=g
    d=decomp(w,L)
    if ent and ent[0][0]<=L: st='in'
    elif w in('没',): st='in'
    elif d: st='compound'
    elif all(CH.get(c,99)<=L for c in w): st='chars'
    elif w in b['allow']: st='allowed'
    else: st='NEW:%s'%(ent[0][0] if ent else 'unlisted')
    if not p and d: p=' '.join(F[x][0] if x in F else E[x][0][1] for x in d);warn.add(('PY',L,w,p))
    if not p or not g: errs.append((L,w,p,g))
    return p or '?',g or '?',st
j=lambda x:json.dumps(x,ensure_ascii=False)
def fmt(b):
    L=['    {',f'        title: {j(b["title"])},',f'        description: {j(b["description"])},','        chapters: [']
    for ci,c in enumerate(b['chapters']):
        L+=['            {',f'                title: {j(c["title"])},',f'                pinyin: {j(c["pinyin"])},',f'                translation: {j(c["translation"])},','                sentences: [']
        for si,s in enumerate(c['sentences']):
            L+=['                    {']+(['                        join: true,'] if s.get('join') else [])+[f'                        en: {j(s["en"])},','                        words: [']
            L+=[f'                            {{ w: {j(w["w"])}, p: {j(w["p"])}, e: {j(w["e"])} }}'+(',' if i<len(s['words'])-1 else '') for i,w in enumerate(s['words'])]
            L+=['                        ]','                    }'+(',' if si<len(c['sentences'])-1 else '')]
        L+=['                ]','            }'+(',' if ci<len(b['chapters'])-1 else '')]
    return '\n'.join(L+['        ]','    }'])

# Words that may break the content rules: read each line found, some are harmless
CONTENT='酒|啤|干杯|舞|猪|火腿|香肠|培根|男朋友|女朋友|约会|恋|吻|爱情|情人|赌|彩票|扑克|打牌|麻将|唱|歌|音乐|钢琴|吉他|二胡|圣诞|算命|佛|拜|鬼|魔|烟'
def read(path):
    b=dict(level=0,file='',title='',desc='',names={},gloss={},allow=set(),chapters=[])
    for n,ln in enumerate(open(path,encoding='utf-8-sig'),1):
        ln=ln.strip()
        if not ln: continue
        m=re.match(r'(LEVEL|FILE|TITLE|DESC|NAME|WORD|ALLOW):\s*(.*)',ln)
        if m:
            k,v=m.groups()
            if k=='LEVEL': b['level']=int(v)
            elif k in('FILE','TITLE','DESC'): b[k.lower()]=v
            elif k=='ALLOW': b['allow']|=set(v.split())
            else:
                w,g=[x.strip() for x in v.split('=',1)]
                g=tuple(x.strip() for x in g.split('|',1)) if '|' in g else g
                b['names' if k=='NAME' else 'gloss'][w]=g
        elif ln.startswith('FOCUS:'):
            b.setdefault('focus',{})[len(b['chapters'])-1]=ln[6:].split()
        elif ln.startswith('#'):
            t,p,e=[x.strip() for x in ln[1:].split('|')];b['chapters'].append((t,p,e,[]))
        else:
            assert '|' in ln and b['chapters'],f'line {n}: needs "Chinese|English" under a # chapter line'
            b['chapters'][-1][3].append(ln)
    assert 1<=b['level']<=6 and re.fullmatch(r'[a-z0-9-]+\.js',b['file']) and b['title'] and b['desc'],'LEVEL, FILE, TITLE or DESC is missing or wrong'
    return b
def repetition(b,per):
    """New words must come back again and again. Reports the words of this level."""
    tot=defaultdict(int);first={}
    for i,p in enumerate(per):
        for w,c in p.items(): tot[w]+=c;first.setdefault(w,i)
    new=[w for w in tot if w in b['allow'] or (w in E and E[w][0][0]==b['level'] and w not in b['names'])]
    print(f"REPETITION: {len(new)} words of this level. First seen per chapter: "+' '.join(str(sum(1 for w in new if first[w]==i)) for i in range(len(per))))
    print('  only once (use them again in later chapters): '+' '.join(w for w in new if tot[w]==1))
    for i,ws in sorted(b.get('focus',{}).items()):
        for w in ws:
            here=per[i].get(w,0);nxt=sum(p.get(w,0) for p in per[i+1:i+4]) if i+3<len(per) else None;bad=[]
            if here<3: bad.append(f'{here}x in its chapter (needs 3)')
            if nxt==0: bad.append('missing in the next 3 chapters')
            if i+3<len(per) and tot[w]<8: bad.append(f'{tot[w]}x in the book (needs 8)')
            if bad: print(f'  FOCUS chapter {i+1} {w}: '+', '.join(bad))
def main():
    global warn,auto,errs
    site=sys.argv[sys.argv.index('--site')+1] if '--site' in sys.argv else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    b=read(sys.argv[1]);warn=set();auto=OrderedDict();errs=[]
    ob=dict(title=b['title'],description=b['desc'],chapters=[]);st=defaultdict(OrderedDict);total=words=0;flags=[];per=[]
    for t,p,e,body in b['chapters']:
        ss=[];n0=total;per.append(defaultdict(int))
        for ln in body:
            zh,en=re.match(r'(.*?)\|((?:(?!\}).)*)$',ln).groups() if '{' not in ln else ((ln[:ln.rindex('|')],ln[ln.rindex('|')+1:]))
            join=zh.startswith('+');zh=zh.lstrip('+');ws=[]
            for w,inl in toks(zh):
                if re.fullmatch('[%s]+'%PUN,w): ws.append(dict(w=w,p='',e=''));continue
                pp,g,s=resolve(w,inl,b);st[s][w]=st[s].get(w,0)+1;total+=len(w);words+=1;per[-1][w]+=1
                ws.append(dict(w=w,p=pp,e=g.replace("'",'’')))
            plain=''.join(w['w'] for w in ws)
            if re.search(CONTENT,plain): flags.append(plain)
            ss.append(dict(en=en.strip(),words=ws,**({'join':True} if join and ss else {})))
        ob['chapters'].append(dict(title=f'{t} ({e})',pinyin=p,translation=e,sentences=ss))
        print(f'  {t}: {len(ss)} sentences, {total-n0} characters')
    print(f"HSK {b['level']} {b['title']}: {total} characters, {words} words, {len(ob['chapters'])} chapters")
    for k,v in st.items():
        if k!='in': print(f'  {k}: '+' '.join(f'{w}x{c}' for w,c in v.items()))
    for x in b['allow']:
        c=st['allowed'].get(x,0) if 'allowed' in st else 0
        if c<3: print(f'  NOTE new word {x} appears only {c} times (aim for 3 or more)')
    repetition(b,per)
    if flags: print('CHECK CONTENT:',*flags,sep='\n  ')
    if '-v' in sys.argv: print('READ THESE automatic meanings and fix any that do not fit with WORD: or {..}\n  '+' | '.join(f'{w}={g}' for (_,w),g in auto.items()))
    for x in sorted(warn,key=str): print('  pinyin to check:',x)
    new={k:list(v) for k,v in st.items() if k.startswith('NEW')}
    if errs or new:
        print('\nNOTHING WRITTEN.');[print('  no pinyin or meaning:',x) for x in errs];[print('  above level',k,v) for k,v in new.items()];sys.exit(1)
    d=os.path.join(site,f"hsk{b['level']}");path=os.path.join(d,b['file']);idx=os.path.join(d,'index.js')
    open(path,'w',encoding='utf-8',newline='\n').write(f"// HSK {b['level']}: {b['title']}\nloadStory("+fmt(ob).strip()+');\n')
    line=f"    {{ file: {j(b['file'])}, title: {j(b['title'])}, description: {j(b['desc'])}, chapters: {len(ob['chapters'])} }},\n"
    s=open(idx,encoding='utf-8').read().replace('\r\n','\n')
    s=re.sub(r'^    \{ file: '+re.escape(j(b['file']))+r'.*\n','',s,flags=re.M)
    head=f"window.STORY_LIST[{b['level']}] = [\n";assert head in s
    open(idx,'w',encoding='utf-8',newline='\n').write(s.replace(head,head+line))
    print(f"\nWROTE {path}\nUPDATED {idx}")
if __name__=='__main__': main()
