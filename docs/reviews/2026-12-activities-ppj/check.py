"""Validate a batch of activity review records against the Matriz (progress-matrix.json).
Usage: python3 -I check.py activities-review.json
Also: python3 -I check.py --coverage <division> <code> [<code>...]   -> coverage of every desafio of that division
"""
import json, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(HERE, '..', '..', '..', 'drizzle', 'seeds', 'data', 'progress-matrix.json')))
GOALS = {g['code']: g for g in M['goals']}
CH = {c['code']: c for c in M['challenges']}
DIVS = ['cub_scouts', 'scouts', 'adventurers', 'rovers', 'leaders']
def gdiv(d): return 'rovers' if d == 'leaders' else d

def coverage(req, linked):
    req = list(dict.fromkeys(req)); miss = [c for c in req if c not in linked]
    cov = len(req) - len(miss)
    band = 'low' if not req else ('complete' if not miss else ('partial' if cov * 2 >= len(req) else 'low'))
    return band, cov, len(req), miss

def check(rec):
    errs, info = [], []
    divs = rec.get('divisions', [])
    for d in divs:
        if d not in DIVS: errs.append(f'unknown division {d}')
    obj = rec.get('objectives_after', {})
    linked = {}
    for d, codes in obj.items():
        if d not in divs: errs.append(f'objectives for {d}, not an activity division')
        for c in codes:
            g = GOALS.get(c)
            if not g: errs.append(f'unknown objective {c}'); continue
            if gdiv(d) not in g['age_groups']: errs.append(f'{c} is not an objective of {d} (matrix: {",".join(g["age_groups"])})')
        linked.setdefault(gdiv(d), set()).update(codes)
    for d in divs:
        if not obj.get(d): errs.append(f'no objectives for division {d}')
    for c in rec.get('desafios_after', []):
        ch = CH.get(c)
        if not ch: errs.append(f'unknown desafio {c}'); continue
        if ch['age_group'] not in [gdiv(d) for d in divs]: errs.append(f'desafio {c} is {ch["age_group"]}, not an activity division')
        band, cov, n, miss = coverage(ch['goal_codes'], linked.get(ch['age_group'], set()))
        if band == 'low': errs.append(f'desafio {c} coverage low ({cov}/{n}, missing {miss}): the app would propose removing it')
        else: info.append(f'{c}: {band} {cov}/{n}' + (f' missing {miss}' if miss else ''))
    # complete-coverage desafios the app review rule will suggest adding
    chosen = set(rec.get('desafios_after', []))
    auto = [c for c, ch in CH.items() if c not in chosen and ch['goal_codes'] and coverage(ch['goal_codes'], linked.get(ch['age_group'], set()))[0] == 'complete' and ch['age_group'] in [gdiv(d) for d in divs]]
    excl = {x['code'] for x in rec.get('desafios_complete_but_excluded', [])}
    for c in auto:
        if c not in excl: errs.append(f'desafio {c} is fully covered by the objectives but not chosen: add it, or list it in desafios_complete_but_excluded with a reason')
    return errs, info

if __name__ == '__main__':
    if sys.argv[1] == '--coverage':
        d = gdiv(sys.argv[2]); linked = set(sys.argv[3:])
        for c, ch in CH.items():
            if ch['age_group'] != d: continue
            band, cov, n, miss = coverage(ch['goal_codes'], linked)
            if cov: print(f'{c} {band} {cov}/{n} missing={miss} :: {ch["title"]}')
        sys.exit()
    data = json.load(open(sys.argv[1]))
    bad = 0
    for rec in data:
        errs, info = check(rec)
        if errs: bad += 1; print(rec.get('id'), 'ERRORS:', *errs, sep='\n  ')
        elif '-v' in sys.argv: print(rec.get('id'), 'ok', '; '.join(info))
    print(f'{len(data)} records, {bad} with errors')
