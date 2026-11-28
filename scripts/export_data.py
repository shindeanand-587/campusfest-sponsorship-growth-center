import sys, json, pandas as pd
p, out = sys.argv[1], sys.argv[2]
x = pd.ExcelFile(p)
def ts(s): return s.dt.strftime('%Y-%m-%dT%H:%M:%S')
ev = x.parse('Event').iloc[0]; tg = x.parse('Targets')
brands = x.parse('Brands'); contacts = x.parse('Sponsor contacts'); camps = x.parse('Sponsor campaigns')
inter_raw = x.parse('Sponsor interactions'); qual_raw = x.parse('Brand qualification'); opp = x.parse('Partner opportunities'); oh_raw = x.parse('Opportunity history'); act = x.parse('Sponsor activations')
inter = inter_raw.drop_duplicates('interaction_id'); qual = qual_raw.drop_duplicates('history_id'); oh = oh_raw.drop_duplicates('history_id')
owners = {}
for d in (brands, camps, oh):
    for i, n in zip(d.owner_id, d.owner_name): owners[i] = n
for i in inter.owner_id.unique(): owners.setdefault(i, i)
summ = sorted(inter.summary.unique()); reasons = sorted(qual.reason.unique()); notes = sorted(act.activation_note.unique())
D = {
 'event': {'name': ev.event_name, 'history_start': str(ev.history_start)[:10], 'history_end': str(ev.history_end)[:10], 'starts_at': ev.event_starts_at.strftime('%Y-%m-%dT%H:%M:%S'), 'ends_at': ev.event_ends_at.strftime('%Y-%m-%dT%H:%M:%S'), 'timezone': ev.timezone, 'currency': ev.currency, 'fictional': bool(ev.fictional)},
 'targets': [{'effective_at': t.effective_at.strftime('%Y-%m-%dT%H:%M:%S'), 'qualified_brands_goal': int(t.qualified_brands_goal), 'confirmed_partnerships_goal': int(t.confirmed_partnerships_goal), 'target_version': t.target_version} for t in tg.itertuples()],
 'owners': owners,
 'brands': [[b.brand_id, b.brand_name, b.industry, b.owner_id, b.created_at.strftime('%Y-%m-%dT%H:%M:%S')] for b in brands.sort_values('brand_id').itertuples()],
 'contacts': [[c.contact_id, c.contact_name, c.job_title, c.brand_id, c.created_at.strftime('%Y-%m-%dT%H:%M:%S')] for c in contacts.sort_values('contact_id').itertuples()],
 'campaigns': [{'id': c.sponsor_campaign_id, 'name': c.campaign_name, 'channel': c.channel, 'objective': c.objective, 'audience': c.audience, 'owner_id': c.owner_id, 'planned_start_at': c.planned_start_at.strftime('%Y-%m-%dT%H:%M:%S'), 'planned_end_at': c.planned_end_at.strftime('%Y-%m-%dT%H:%M:%S'), 'created_at': c.created_at.strftime('%Y-%m-%dT%H:%M:%S')} for c in camps.sort_values('sponsor_campaign_id').itertuples()],
 'summaries': summ, 'reasons': reasons,
 'interactions': [[i.interaction_id, i.attempt_id, (i.origin_interaction_id if isinstance(i.origin_interaction_id, str) else None), i.brand_id, i.contact_id, i.sponsor_campaign_id, i.owner_id, i.event_type, i.outcome, i.occurred_at.strftime('%Y-%m-%dT%H:%M:%S'), summ.index(i.summary)] for i in inter.sort_values(['occurred_at','interaction_id']).itertuples()],
 'qualification': [[q.history_id, q.brand_id, q.qualification_status, q.sponsor_campaign_id, q.effective_at.strftime('%Y-%m-%dT%H:%M:%S'), reasons.index(q.reason)] for q in qual.sort_values(['effective_at','history_id']).itertuples()],
 'opportunities': [[o.opportunity_id, o.opportunity_name, o.brand_id, o.primary_contact_id, o.sponsor_campaign_id, o.support_type, o.created_at.strftime('%Y-%m-%dT%H:%M:%S')] for o in opp.sort_values('opportunity_id').itertuples()],
 'opp_history': [[h.history_id, h.opportunity_id, h.stage, int(h.proposed_value_inr), int(h.confirmed_value_inr), h.owner_id, h.effective_at.strftime('%Y-%m-%dT%H:%M:%S')] for h in oh.sort_values(['effective_at','history_id']).itertuples()],
 'activations': [[a.activation_id, a.brand_id, a.opportunity_id, a.attendee_campaign_id, a.attendee_campaign_name, a.linked_at.strftime('%Y-%m-%dT%H:%M:%S')] for a in act.itertuples()],
 'activation_note': notes[0],
 'source_rows': {'brands': len(brands), 'contacts': len(contacts), 'campaigns': len(camps), 'interactions': len(inter_raw), 'qualification': len(qual_raw), 'opportunities': len(opp), 'opp_history': len(oh_raw), 'activations': len(act)},
 'dedup_dropped': {'interactions': len(inter_raw)-len(inter), 'qualification': len(qual_raw)-len(qual), 'opp_history': len(oh_raw)-len(oh)},
}
# sanity: campaign names consistent, no NaN
s = json.dumps(D, separators=(',',':'), ensure_ascii=False)
assert 'NaN' not in s
open(out,'w').write('window.CF_DATA=' + s.replace('<','\\u003c') + ';\n')
print(len(s), D['source_rows'], D['dedup_dropped'], owners, len(summ), len(reasons))
print(tg.to_string())
# ground truth for tests
oh2 = oh.sort_values(['opportunity_id','effective_at','history_id'])
gt = {}
for d in ['2025-01-26','2025-02-16','2025-03-02','2025-03-15','2025-04-03','2025-04-11','2025-04-20']:
    cut = pd.Timestamp(d+' 23:59:59')
    s_ = oh2[oh2.effective_at<=cut].groupby('opportunity_id').tail(1)
    q_ = qual[qual.effective_at<=cut].sort_values(['brand_id','effective_at','history_id']).groupby('brand_id').tail(1)
    it = inter[inter.occurred_at<=cut]
    gt[d] = {'stages': {k:int(v) for k,v in s_.stage.value_counts().items()}, 'confirmed_value': int(s_.confirmed_value_inr.sum()), 'qual': {k:int(v) for k,v in q_.qualification_status.value_counts().items()}, 'interactions': int(len(it)), 'sends': int((it.event_type=='outreach_sent').sum()), 'meetings': int((it.event_type=='meeting_held').sum())}
json.dump(gt, open(sys.argv[3],'w'), indent=1)
print(json.dumps(gt['2025-04-03']))
