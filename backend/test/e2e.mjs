const B='http://127.0.0.1:8888/api';
let fails=0;
const call=async(method,path,token,body)=>{
  const r=await fetch(B+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
  let j={};try{j=await r.json()}catch{}
  return {s:r.status,...j};
};
const t=(name,cond,extra)=>{ if(!cond){fails++;console.log('FAIL',name,extra?JSON.stringify(extra).slice(0,300):'')} else console.log('ok  ',name)};

const own=await call('POST','/login',null,{email:'admin@admin.com',password:'admin123'});
const O=own.result?.token; t('owner login',!!O,own);
const shops=(await call('GET','/shop/listAll',O)).result; t('3 shops',shops?.length===3,shops);
const [s1,s2]=shops.slice().reverse();

const mkEmp=async(email,shop,lim)=>call('POST','/employee/create',O,{name:'Emp',email,password:'secret1',shop:shop._id,discountLimit:lim,couponLimit:3,permissions:{addProduct:true,editProduct:false}});
let e1=await mkEmp('e1@x.com',s1,5); t('create employee',e1.success,e1);
let e2=await mkEmp('e2@x.com',s2,0); t('create employee 2',e2.success,e2);
t('dup email blocked',(await mkEmp('e1@x.com',s1,5)).s===409);
const E1=(await call('POST','/login',null,{email:'e1@x.com',password:'secret1'})).result?.token;
const E2=(await call('POST','/login',null,{email:'e2@x.com',password:'secret1'})).result?.token;
t('employee login',!!E1&&!!E2);

// products
const p=await call('POST','/product/create',O,{name:'Fan',price:1000,category:'electric',shop:s1._id,initialStock:10}); t('owner product',p.success,p);
const PID=p.result._id;
const pe=await call('POST','/product/create',E1,{name:'Sofa',price:5000,category:'furniture',initialStock:3}); t('employee adds product w/ stock',pe.success,pe);
t('employee cannot edit product (no perm)',(await call('PATCH','/product/update/'+PID,E1,{name:'x'})).s===403);
t('employee cannot delete',(await call('DELETE','/product/delete/'+PID,E1)).s===403);
t('employee cannot change shop via body', (await call('POST','/stock/adjust',E1,{product:PID,quantity:5,shop:s2._id})).success);
const st1=(await call('GET','/stocklevel/listAll',E1)).result||[]; 
t('employee sees only own shop stock',st1.length>0&&st1.every(r=>(r.shop._id||r.shop)===s1._id),st1.map(r=>r.shop?.name));
const st2=(await call('GET','/stocklevel/listAll',E2)); t('shop2 employee sees no shop1 stock',(st2.result||[]).length===0,st2);

// owner-only things
t('employee cannot create coupon',(await call('POST','/coupon/create',E1,{code:'X',value:5})).s===403);
t('employee cannot create shop',(await call('POST','/shop/create',E1,{name:'x'})).s===403);
t('employee cannot create emi plan',(await call('POST','/emiplan/create',E1,{name:'x',months:3})).s===403);
t('employee cannot list employees',(await call('GET','/employee/list',E1)).s===403);
t('employee cannot use legacy invoice',(await call('GET','/invoice/list',E1)).s===403);
t('employee cannot change settings',(await call('PATCH','/setting/updateManySetting',E1,{})).s===403);
t('employee cannot change owner password',(await call('PATCH','/admin/password-update/'+own.result._id,E1,{password:'hacked12345'})).s===403);
t('no token rejected',(await call('GET','/sale/list')).s===401);

const cup=await call('POST','/coupon/create',O,{code:'save50',type:'fixed',value:50}); t('owner coupon',cup.success,cup);
t('coupon validate (employee)',(await call('GET','/coupon/validate?code=SAVE50',E1)).success);
t('bad coupon',(await call('GET','/coupon/validate?code=NOPE',E1)).s===400);

// customer
const cl=await call('POST','/client/create',E1,{name:'Rahim',phone:'017'}); t('employee creates customer',cl.success,cl);
const CL=cl.result._id;

// 1) cash sale within limit (5%), with coupon. 2 fans = 2000, 5% = 100, coupon 50 -> 1850
t('discount + coupon together blocked',(await call('POST','/sale/create',E1,{items:[{product:PID,quantity:2}],discountPercent:5,couponCode:'SAVE50'})).s===400);
let sale=await call('POST','/sale/create',E1,{client:CL,items:[{product:PID,quantity:2,price:1}],couponCode:'SAVE50'});
t('cash sale with coupon within limit (2.5% <= 3%)',sale.s===200&&sale.result.total===1950&&sale.result.paid===1950&&sale.result.paymentStatus==='paid',sale);
const d5=await call('POST','/sale/create',E1,{items:[{product:PID,quantity:1}],discountPercent:5});
t('discount within limit goes straight through',d5.s===200&&d5.result.total===950,d5);
t('client price ignored',sale.result?.items?.[0]?.price===1000);
const st=(await call('GET','/stocklevel/listAll',E1)).result.find(r=>(r.product._id||r.product)===PID);
t('stock decremented 15->12',st.quantity===12,st);

// 2) over-limit discount -> approval
let big=await call('POST','/sale/create',E1,{client:CL,items:[{product:PID,quantity:1}],discountPercent:20});
t('over-limit goes to approval',big.s===202&&big.result.status==='awaiting_approval',big);
const stB=(await call('GET','/stocklevel/listAll',E1)).result.find(r=>(r.product._id||r.product)===PID);
t('stock untouched while awaiting',stB.quantity===12);
const inbox=(await call('GET','/approvalrequest/listAll',O)).result; const req1=inbox.find(r=>r.type==='discount'&&r.status==='pending');
t('owner sees request',!!req1,inbox);
t('employee cannot approve',(await call('PATCH','/approvalrequest/decide/'+req1._id,E1,{decision:'approved'})).s===403);
const dec=await call('PATCH','/approvalrequest/decide/'+req1._id,O,{decision:'approved'}); t('owner approves',dec.success,dec);
const bigAfter=await call('GET','/sale/read/'+big.result._id,E1);
t('sale completed after approval',bigAfter.result.status==='completed'&&bigAfter.result.total===800&&bigAfter.result.paid===800,bigAfter.result);
t('double decision blocked',(await call('PATCH','/approvalrequest/decide/'+req1._id,O,{decision:'rejected'})).s===409);

// 2b) rejected path
let big2=await call('POST','/sale/create',E1,{items:[{product:PID,quantity:1}],discountPercent:30});
const req2=(await call('GET','/approvalrequest/listAll',O)).result.find(r=>r.status==='pending');
await call('PATCH','/approvalrequest/decide/'+req2._id,O,{decision:'rejected',note:'too high'});
t('rejected sale',(await call('GET','/sale/read/'+big2.result._id,O)).result.status==='rejected');

// 3) partial cash + due payment
let part=await call('POST','/sale/create',E1,{client:CL,items:[{product:PID,quantity:1}],paidAmount:400});
t('partial sale',part.result.paid===400&&part.result.due===600&&part.result.paymentStatus==='partially',part);
t('overpay blocked',(await call('POST','/salepayment/create',E1,{sale:part.result._id,amount:700})).s===400);
const pay=await call('POST','/salepayment/create',E1,{sale:part.result._id,amount:600}); t('due payment',pay.success,pay);
t('now paid',(await call('GET','/sale/read/'+part.result._id,E1)).result.paymentStatus==='paid');

// 4) EMI: plan 12 months 10% interest, min down 20%
const plan=(await call('GET','/emiplan/listAll',E1)).result.find(x=>x.months===12);
const sofa=pe.result._id;
t('low down blocked',(await call('POST','/sale/create',E1,{items:[{product:sofa,quantity:1}],paymentType:'emi',emiPlan:plan._id,downPayment:100})).s===400);
let emi=await call('POST','/sale/create',E1,{client:CL,items:[{product:sofa,quantity:1}],paymentType:'emi',emiPlan:plan._id,downPayment:1000});
// financed 4000 + 10% = 4400 ; grand 5400 ; 12 installments
t('emi sale',emi.s===200&&emi.result.grandTotal===5400&&emi.result.emi.installments.length===12&&emi.result.paid===1000&&emi.result.due===4400,emi.result);
const sumInst=emi.result.emi.installments.reduce((a,i)=>a+i.amount,0); t('installments sum to financed+interest',Math.abs(sumInst-4400)<0.001,sumInst);
const e=await call('POST','/salepayment/create',E1,{sale:emi.result._id,amount:400}); t('emi payment',e.success&&e.result.kind==='emi',e);
const eAfter=(await call('GET','/sale/read/'+emi.result._id,E1)).result;
t('first installment covered',eAfter.emi.installments[0].paid>0&&eAfter.due===4000,eAfter.emi.installments[0]);

// 5) isolation: shop2 employee can't see/pay/return shop1 sale
t('cross-shop read blocked',(await call('GET','/sale/read/'+sale.result._id,E2)).s===404);
t('cross-shop payment blocked',(await call('POST','/salepayment/create',E2,{sale:emi.result._id,amount:10})).s===404);
t('cross-shop list empty',((await call('GET','/sale/listAll',E2)).result||[]).length===0);
t('employee cannot edit sale',(await call('PATCH','/sale/update/'+sale.result._id,E1,{total:1})).s===403);

// 6) return request -> owner approval -> restock + refund
const rr=await call('POST','/salereturn/create',E1,{sale:sale.result._id,type:'return',items:[{product:PID,quantity:1}],reason:'faulty'});
t('return request pending',rr.s===202&&rr.result.status==='pending'&&rr.result.refundAmount===975,rr);
t('over-return blocked',(await call('POST','/salereturn/create',E1,{sale:sale.result._id,items:[{product:PID,quantity:5}]})).s===400);
const stBefore=(await call('GET','/stocklevel/listAll',E1)).result.find(r=>(r.product._id||r.product)===PID).quantity;
const reqR=(await call('GET','/approvalrequest/listAll',O)).result.find(r=>r.type==='return'&&r.status==='pending');
t('return in owner inbox',!!reqR);
const dr=await call('PATCH','/approvalrequest/decide/'+reqR._id,O,{decision:'approved'}); t('owner approves return',dr.success,dr);
const stAfter=(await call('GET','/stocklevel/listAll',E1)).result.find(r=>(r.product._id||r.product)===PID).quantity;
t('stock restored',stAfter===stBefore+1,[stBefore,stAfter]);
const sAfter=(await call('GET','/sale/read/'+sale.result._id,E1)).result; t('refund recorded',sAfter.refunded===975,sAfter);

// 7) reports
const cash=await call('GET','/report/daily-cash',O); t('daily cash (owner, all shops)',cash.success&&cash.result.shops.length>=1,cash);
const cashE=await call('GET','/report/daily-cash',E1); t('daily cash employee = own shop only',cashE.result.shops.length===1,cashE);
const sel=await call('GET','/report/sellers',O); t('seller report',sel.success&&sel.result.length>=1,sel);
const dash=await call('GET','/report/dashboard',O); t('dashboard',dash.success,dash);
const stk=await call('GET','/report/stock',E1); t('stock report scoped',stk.success&&stk.result.every(r=>String(r.shop._id||r.shop)===s1._id),stk);

// 7b) new rules
const big50=await call('POST','/coupon/create',O,{code:'BIG500',type:'fixed',value:500}); t('big coupon created',big50.success);
const cOver=await call('POST','/sale/create',E1,{items:[{product:PID,quantity:1}],couponCode:'BIG500'});
t('coupon above employee limit needs approval',cOver.s===202&&cOver.result.status==='awaiting_approval',cOver);
t('coupon approval request recorded',(await call('GET','/approvalrequest/listAll',O)).result.some(r=>r.status==='pending'&&/Coupon BIG500/.test(r.summary)));
const planB=(await call('GET','/emiplan/listAll',E1)).result[0];
t('EMI + discount blocked',(await call('POST','/sale/create',E1,{items:[{product:sofa,quantity:1}],paymentType:'emi',emiPlan:planB._id,downPayment:2000,discountPercent:2})).s===400);
t('EMI + coupon blocked',(await call('POST','/sale/create',E1,{items:[{product:sofa,quantity:1}],paymentType:'emi',emiPlan:planB._id,downPayment:2000,couponCode:'SAVE50'})).s===400);
const empList=(await call('GET','/employee/list',O)).result; t('employee list has created date + coupon limit',empList.every(x=>x.created&&x.couponLimit===3),empList);
const lamp=await call('POST','/product/create',O,{name:'Lamp2',price:300}); // no stock anywhere
const prodE1=(await call('GET','/product/listAll',E1)).result||[];
t('employee sees only products stocked in own branch',prodE1.length>0&&!prodE1.some(p=>p.name==='Lamp2')&&prodE1.some(p=>p._id===PID),prodE1.map(p=>p.name));
t('employee branch 2 sees no products',((await call('GET','/product/listAll',E2)).result||[]).length===0);
t('employee cannot read other branch product',(await call('GET','/product/read/'+PID,E2)).s===404);
t('employee cannot sell other branch product',(await call('POST','/sale/create',E2,{items:[{product:PID,quantity:1}]})).s===409);
const av=await call('GET','/stock/availability?q=Fan',E2);
const avRow=av.result?.[0];
t('availability: other branch has it, mine does not, no quantities for employee',avRow?.branches.find(b=>b.shopId===s1._id)?.available===true&&avRow?.branches.find(b=>b.shopId===s2._id)?.available===false&&avRow.branches.every(b=>b.quantity===undefined),av);
t('availability gives owner quantities',(await call('GET','/stock/availability?q=Fan',O)).result?.[0]?.branches.some(b=>typeof b.quantity==='number'));
const dashE=(await call('GET','/report/dashboard',E1)).result; t('employee dashboard has no money',dashE.revenueToday===undefined&&dashE.cashToday===undefined&&typeof dashE.itemsToday==='number',dashE);
const ovE2=(await call('GET','/report/overview?days=7',E1)).result; t('employee overview has no revenue',!JSON.stringify(ovE2).includes('revenue')&&ovE2.daily.every(d=>d.revenue===undefined),ovE2);
const selE=(await call('GET','/report/sellers',E1)).result; t('employee seller report has no money',selE.every(r=>r.revenue===undefined&&r.collected===undefined),selE);
t('employee cannot see concessions report',(await call('GET','/report/concessions',E1)).s===403);
const conc=await call('GET','/report/concessions',O); t('owner concessions per shop',conc.success&&conc.result.shops.length>=1&&conc.result.totals.couponCount>=1&&conc.result.totals.discountCount>=1&&conc.result.coupons.some(c=>c.code==='SAVE50'),conc);
const ovO2=(await call('GET','/report/overview?days=7',O)).result; t('owner overview has branches with stock info',ovO2.branches.length===3&&ovO2.branches.some(b=>b.stockUnits>0&&b.revenue>0),ovO2.branches);

// 8) disabled employee is locked out immediately
await call('PATCH','/employee/update/'+e2.result._id,O,{enabled:false});
t('disabled employee token rejected',(await call('GET','/sale/list',E2)).s===401);
t('disabled employee cannot login',(await call('POST','/login',null,{email:'e2@x.com',password:'secret1'})).s===409);


// 9) portals, barcode, shop restriction, chart data
t('owner cannot use employee portal',(await call('POST','/login',null,{email:'admin@admin.com',password:'admin123',portal:'employee'})).s===403);
t('employee cannot use owner portal',(await call('POST','/login',null,{email:'e1@x.com',password:'secret1',portal:'owner'})).s===403);
t('owner portal ok',(await call('POST','/login',null,{email:'admin@admin.com',password:'admin123',portal:'owner'})).success);
t('employee portal ok',(await call('POST','/login',null,{email:'e1@x.com',password:'secret1',portal:'employee'})).success);
const gen=(await call('GET','/product/read/'+PID,E1)).result;
t('barcode auto-generated (EAN13)',/^200\d{10}$/.test(gen.barcode),gen);
const byCode=await call('GET','/product/filter?filter=barcode&equal='+gen.barcode,E1);
t('lookup by barcode',byCode.result?.[0]?._id===PID,byCode);
t('duplicate barcode blocked',(await call('POST','/product/create',O,{name:'Dup',price:1,barcode:gen.barcode})).s===409);
const custom=await call('POST','/product/create',O,{name:'Lamp',price:300,barcode:'8901234567890'}); t('custom barcode kept',custom.result?.barcode==='8901234567890',custom);
const shopsE=(await call('GET','/shop/listAll',E1)).result; t('employee sees only own shop',shopsE.length===1&&shopsE[0]._id===s1._id,shopsE);
t('employee cannot read other shop',(await call('GET','/shop/read/'+s2._id,E1)).s===404);
const ovO=await call('GET','/report/overview?days=7',O); t('overview owner',ovO.success&&ovO.result.daily.length===7&&ovO.result.shops.length>=1&&ovO.result.topProducts.length>=1,ovO);
const ovE=await call('GET','/report/overview?days=7',E1); t('overview employee scoped',ovE.success&&ovE.result.shops.length<=1,ovE);

console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');
