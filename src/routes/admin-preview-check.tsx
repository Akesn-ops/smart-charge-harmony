import { createFileRoute } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, TrendingUp, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SignedInNavigation } from '@/components/SignedInNavigation';
import { AdminTodo } from '@/components/admin/AdminTodo';
import { AdminNetwork } from '@/components/admin/AdminNetwork';
import { AdminSettings } from './_authenticated/admin.settings';
export const Route = createFileRoute('/admin-preview-check')({ ssr: false, component: Check });
function Check() {
 const qc = useQueryClient(); const {t}=useTranslation();
 const mode = typeof window === 'undefined' ? 'todo' : new URLSearchParams(window.location.search).get('mode');
 useMemo(()=>{
 const keys=['admin-pending-chargers','admin-rereview-chargers','admin-support','admin-host-leads','admin-overview','admin-growth','admin-payment-sessions','admin-health','admin-wallet-interest','admin-account-deletions','admin-countries','admin-currency-rates'];
 for (const key of keys) qc.setQueryDefaults([key],{enabled:false, staleTime:Infinity});
 const country={code:'LB',names:{en:'Lebanon',ar:'لبنان',fr:'Liban',es:'Líbano'},is_open:true,wallet_enabled:false,languages:['ar','en','fr'],default_language:'ar',currency:'USD',payment_methods:['cash','whish'],map_center:[33.9,35.5],map_zoom:10,search_bbox:[35,33,37,35],mapbox_country_filter:'lb',support_whatsapp:'',secondary_currency:{code:'LBP',ratePerPrimary:89500},cities:[],platform_fee_rate:0,avg_price_per_kwh:0.3,demo_hide_threshold:5,demo_hidden:false,time_zone:'Asia/Beirut'};
 qc.setQueryData(['admin-countries'],[country]); qc.setQueryData(['admin-currency-rates'],[{code:'LB',names:country.names,currency:'USD',secondary:country.secondary_currency,updatedAt:null,updatedBy:null}]);
 qc.setQueryData(['admin-pending-chargers'],[{id:'00000000-0000-4000-8000-000000000001',name:'Sample charger',created_at:'2026-10-23T02:00:00Z',address:'Sample address',city:'',power_kw:7,connector:'type2',currency:'USD',price_per_kwh:.3,latitude:33.9,longitude:35.5,photo:null}]);
 qc.setQueryData(['admin-rereview-chargers'],[]);
 qc.setQueryData(['admin-support','open',''],[{id:'00000000-0000-4000-8000-000000000002',category:'charging',message:'Sample support request',status:'open',created_at:'2026-10-22T12:00:00Z',sender:{name:'Sample driver',email:null,signedIn:true},replies:[],charger:null,session:null}]);
 qc.setQueryData(['admin-host-leads','new',''],{pages:[{rows:[{id:'00000000-0000-4000-8000-000000000003',name:'Sample host',phone:'00000000',created_at:'2026-10-21T12:00:00Z',has_charger:true,status:'new'}],hasMore:false}],pageParams:[0]});
 const metrics={new_drivers:2,new_hosts:1,chargers_pending:1,chargers_approved:0,chargers_rejected:0,bookings_made:3,bookings_cancelled:0,sessions_completed:2,kwh:12,amount:3.6,escalations:0};
 const daily=Array.from({length:30},(_,i)=>({date:`2026-10-${String(i+1).padStart(2,'0')}`,bookings:i%5,sessions:i%3}));
 qc.setQueryData(['admin-overview'],{generatedAt:'2026-10-23T02:00:00Z',countries:[{code:'LB',currency:'USD',windows:{today:metrics,d7:metrics,d30:metrics},now:{pending_approvals:1,open_requests:1,stale_power:null}}],daily,dailyByCountry:{LB:daily},skipped:[]});
 qc.setQueryData(['admin-growth'],{totals:{users:3,drivers:2,hosts:1},daily:[],bySource:[],byRef:[],chargersBySource:[]});
 qc.setQueryData(['admin-payment-sessions'],[{id:'sample',chargers:{name:'Sample charger'},payment_method:null,final_cost:3.6,currency:'USD',created_at:'2026-10-22T12:00:00Z'}]);
 qc.setQueryData(['admin-health'],{counts:{}}); qc.setQueryData(['admin-wallet-interest'],{byCountry:{}}); qc.setQueryData(['admin-account-deletions'],{total:0,byDay:[]});
 },[qc]);
 const links=[{to:'/admin',label:t('admin_space.todo'),icon:ClipboardCheck,count:3},{to:'/admin/network',label:t('admin_space.network'),icon:TrendingUp},{to:'/admin/settings',label:t('admin_space.settings'),icon:Settings}];
 return <div className="admin-space"><SignedInNavigation mainLinks={links} adminLinks={[]} accountLinks={[]} bell={null} language={null} help={null} modeSwitch={null} signOut={null}/>{mode==='network'?<AdminNetwork/>:mode==='settings'?<AdminSettings/>:<AdminTodo/>}</div>;
}
