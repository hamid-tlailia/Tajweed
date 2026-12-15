import json,collections as C
inv=json.load(open('inventory.json'))
el=[x for x in inv if x['synthetic']=='False']
def tab(title,keyf,multi=False):
    print('\n##',title)
    print('%-44s %4s %4s %4s %3s | eng FP FN | D FP FN'%('value','n','stop','conn','unc'))
    g=C.defaultdict(list)
    for x in el:
        ks=keyf(x)
        for k in (ks if multi else [ks]): g[k].append(x)
    for k,xs in sorted(g.items(),key=lambda t:-len(t[1])):
        c=C.Counter(x['human'] for x in xs)
        f=lambda col,h,v: sum(1 for x in xs if x['human']==h and x[col]==v)
        print('%-44s %4d %4d %4d %3d | %6d %3d | %2d %3d'%(str(k)[:44],len(xs),c['stop'],c['conn'],c['unc'],f('engine_stop','conn','True'),f('engine_stop','stop','False'),f('method_D','conn','True'),f('method_D','stop','False')))
tab('Tajweed rule at the junction (from the text)',lambda x:[r for r in x['exp_junction_rules'].split('|') if r and not r.startswith('mushaddad')] or ['none'],True)
tab('Next word opens with a doubled letter',lambda x:'mushaddad first' if 'mushaddad_first' in x['exp_junction_rules'] else 'no')
tab('Expected final of the first word',lambda x:x['exp_final'])
tab('How the next word starts',lambda x:x['exp_next_start'])
tab('First consonant class of the next word',lambda x:x['exp_next_cons_class'])
tab('Waqf symbol on the first word',lambda x:x['exp_waqf_symbol'] or 'none')
tab('Ayah end inside the junction',lambda x:x['exp_ayah_end'])
tab('Next word opens with a conjunction',lambda x:x['ctx_next_conj'] or 'none')
tab('First word is a particle that needs continuation',lambda x:x['ctx_prev_continuation_particle'])
tab('Measured pausal form',lambda x:x['obs_pausal_measured'])
tab('Expected final x measured pausal (only where pausal applies)',lambda x:(x['exp_final'].split('_')[0]+' / '+x['obs_pausal_measured']))
tab('Recording condition',lambda x:x['condition'])
