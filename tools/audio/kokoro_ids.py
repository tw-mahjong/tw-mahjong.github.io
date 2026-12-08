# 把 phrases.py 的台灣注音轉成 Kokoro v1.1-zh 的音素字串（misaki zh_frontend 的格式：聲母＋韻母一個字＋聲調數字）
import json, sys
from phrases import P, Q, Q_EXCL
FIN = {'ㄧㄚ':'压','ㄧㄝ':'ㄝ','ㄧㄢ':'言','ㄧㄤ':'阳','ㄧㄠ':'要','ㄧㄣ':'阴','ㄧㄥ':'应','ㄩㄥ':'用','ㄧㄡ':'又','ㄨㄥ':'中',
       'ㄨㄚ':'穵','ㄨㄞ':'外','ㄨㄢ':'万','ㄨㄤ':'王','ㄨㄟ':'为','ㄨㄣ':'文','ㄨㄛ':'我','ㄩㄝ':'月','ㄩㄢ':'元','ㄩㄣ':'云'}
INI = set('ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ')
EXCL = {'碰','吃','槓','胡了','自摸','暗槓','加槓','聽牌','我要胡了喔','快點啦','又放槍了','運氣真好','好牌','天聽','地聽','七搶一','八仙過海','槓上開花','海底撈月','一炮雙響','補花','穩了穩了','大牌來了','恭喜恭喜','別放槍喔','牌好爛喔'}
def syl(s, tone):
    ini = s[0] if s[0] in INI else ''
    rest = s[len(ini):]
    if not rest: fin = '十' if ini in 'ㄓㄔㄕㄖ' else 'ㄭ'
    elif rest == 'ㄨㄥ' and not ini: fin = '瓮'
    elif len(rest) == 1: fin = rest
    else: fin = FIN[rest]
    return ini + fin + str(tone)
def conv(k, bopo):
    ss = [(x[:-1], int(x[-1])) for x in bopo.split()]
    # 三聲變調：連續三聲，前面的變二聲（由後往前）
    t = [x[1] for x in ss]
    for i in range(len(t) - 2, -1, -1):
        if t[i] == 3 and t[i + 1] == 3: t[i] = 2
    out = ''.join(syl(s, tt) for (s, _), tt in zip(ss, t))
    return out + ('!' if k in EXCL or k in Q_EXCL else '.')
if __name__ == '__main__':
    out = {k: conv(k, v) for k, v in P.items()}
    json.dump(out, open('kokoro_ph.json', 'w'), ensure_ascii=False)
    json.dump({k: conv(k, v) for k, v in Q.items()}, open('kokoro_ph_q.json', 'w'), ensure_ascii=False)
    for k in ['碰','胡了','等我一下','五筒','謝謝大家','東風','擲骰定莊','聲音開啟','連六拉六']: print(k, out[k])
    print(len(out))
