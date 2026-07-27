(function(){
  'use strict';

  const text = (ar,en) => currentLang==='ar'?ar:en;
  const positiveOutstanding = project => Math.max(0, calculateProjectFinancials(project).outstanding);

  function portfolioFinancials(){
    const rows=projects.map(project=>({project,financials:calculateProjectFinancials(project)}));
    return {
      rows,
      totalInvoice:rows.reduce((sum,row)=>sum+row.financials.totalInvoice,0),
      revenueBeforeVat:rows.reduce((sum,row)=>sum+row.financials.revenueBeforeVat,0),
      vat:rows.reduce((sum,row)=>sum+row.financials.vat,0),
      paid:rows.reduce((sum,row)=>sum+row.financials.paidAmount,0),
      outstanding:rows.reduce((sum,row)=>sum+Math.max(0,row.financials.outstanding),0),
      clientCredit:rows.reduce((sum,row)=>sum+Math.max(0,-row.financials.outstanding),0),
      cost:rows.reduce((sum,row)=>sum+row.financials.actualCost,0),
      netProfit:rows.reduce((sum,row)=>sum+row.financials.netProfit,0),
      losses:rows.filter(row=>row.financials.isLoss)
    };
  }

  function paymentStatus(financials){
    if(financials.totalInvoice<=0)return {key:'not-invoiced',label:text('غير مفوتر','Not invoiced')};
    if(financials.outstanding<=0)return {key:'paid',label:financials.outstanding<0?text('رصيد للعميل','Client credit'):text('مدفوع','Paid')};
    if(financials.paidAmount>0)return {key:'partial',label:text('مدفوع جزئياً','Partially paid')};
    return {key:'unpaid',label:text('غير مدفوع','Unpaid')};
  }

  function renderFinanceOverview(){
    const section=document.getElementById('finance');
    if(!section)return;
    let host=document.getElementById('financeOverview');
    if(!host){
      host=document.createElement('div');
      host.id='financeOverview';
      host.className='finance-overview';
      section.prepend(host);
    }
    const portfolio=portfolioFinancials();
    const margin=portfolio.revenueBeforeVat?portfolio.netProfit/portfolio.revenueBeforeVat*100:0;
    const exposure=portfolio.rows
      .filter(row=>row.financials.outstanding>0||row.financials.isLoss)
      .sort((a,b)=>Math.max(b.financials.outstanding,0)-Math.max(a.financials.outstanding,0))
      .slice(0,8);

    host.innerHTML=`
      <div class="finance-overview-head">
        <div><span class="eyebrow">${text('المركز المالي','Finance command center')}</span><h2>${text('نظرة مالية موحدة','Unified financial overview')}</h2><p>${text('الفواتير والتحصيل والتكلفة والربح من نفس معادلات المشروعات.','Invoices, collections, costs and profit from one calculation source.')}</p></div>
        <span class="finance-health ${portfolio.losses.length?'has-loss':'healthy'}">${portfolio.losses.length?text(`${portfolio.losses.length} مشروع خاسر`,`${portfolio.losses.length} loss project(s)`):text('المحفظة رابحة','Portfolio profitable')}</span>
      </div>
      <div class="finance-kpi-grid">
        <div><small>${text('إجمالي الفواتير','Total invoices')}</small><b>${money(portfolio.totalInvoice)}</b></div>
        <div><small>${text('المحصل من العملاء','Collected')}</small><b>${money(portfolio.paid)}</b></div>
        <div class="finance-warning"><small>${text('المبالغ المستحقة','Outstanding')}</small><b>${money(portfolio.outstanding)}</b></div>
        <div><small>${text('الإيراد قبل الضريبة','Revenue before VAT')}</small><b>${money(portfolio.revenueBeforeVat)}</b></div>
        <div><small>${text('التكلفة الفعلية','Actual cost')}</small><b>${money(portfolio.cost)}</b></div>
        <div class="${portfolio.netProfit<0?'finance-loss':'finance-profit'}"><small>${text('صافي الربح','Net profit')}</small><b>${money(portfolio.netProfit)}</b><span>${Math.round(margin)}%</span></div>
        <div><small>${text('ضريبة القيمة المضافة','VAT liability')}</small><b>${money(portfolio.vat)}</b></div>
        <div><small>${text('رصيد زائد للعملاء','Client credit')}</small><b>${money(portfolio.clientCredit)}</b></div>
      </div>
      <article class="finance-exposure">
        <div class="section-heading"><div><span class="eyebrow">${text('متابعة','Attention')}</span><h3>${text('مشروعات تحتاج متابعة مالية','Projects needing financial attention')}</h3></div></div>
        ${exposure.map(row=>{
          const status=paymentStatus(row.financials);
          const index=projects.indexOf(row.project);
          return `<button class="finance-exposure-row" type="button" onclick="openProjectDetails(${index})"><span><b>${escapeHtml(row.project.name||'Project')}</b><small>${escapeHtml(row.project.client||'Client')} · ${status.label}</small></span><span><strong>${money(Math.max(0,row.financials.outstanding))}</strong><small>${text('مستحق','outstanding')}</small></span>${row.financials.isLoss?`<em>${text('خسارة','Loss')} ${money(Math.abs(row.financials.netProfit))}</em>`:''}<i>→</i></button>`;
        }).join('')||`<div class="empty-state">${text('لا توجد مخاطر مالية حالياً.','No financial risks at the moment.')}</div>`}
      </article>`;
  }

  const baseRenderFinance=window.renderFinance;
  window.renderFinance=function(){
    if(typeof baseRenderFinance==='function')baseRenderFinance.apply(this,arguments);
    renderFinanceOverview();
  };

  function financialSnapshot(project){
    if(!project)return null;
    const f=calculateProjectFinancials(project);
    return {
      baseRevenue:f.baseRevenue,
      companyPercent:f.companyPercent,
      companyFee:f.companyFee,
      vat:f.vat,
      totalInvoice:f.totalInvoice,
      paidAmount:f.paidAmount,
      outstanding:f.outstanding,
      actualCost:f.actualCost,
      netProfit:f.netProfit
    };
  }

  function changedFinancialFields(before,after){
    if(!after)return [];
    return Object.keys(after).filter(key=>!before||Number(before[key]||0)!==Number(after[key]||0));
  }

  const baseSaveForm=window.saveForm;
  window.saveForm=async function(event){
    const form=event?.currentTarget||event?.target;
    const isProject=form?.dataset?.type==='project';
    const index=isProject&&form.dataset.editIndex!==''?Number(form.dataset.editIndex):null;
    const beforeProject=isProject&&index!==null?{...projects[index]}:null;
    const before=financialSnapshot(beforeProject);
    const result=await baseSaveForm.apply(this,arguments);

    if(isProject){
      const submittedName=String(new FormData(form).get('name')||'');
      const savedProject=index===null?projects[projects.length-1]:(projects[index]||projects.find(project=>project.name===submittedName));
      const after=financialSnapshot(savedProject);
      const changed=changedFinancialFields(before,after);
      if(changed.length){
        logActivity('finance',index===null?'created':'updated',savedProject?.name||'Project',{
          project:savedProject?.name||'',
          changedFields:changed,
          previous:before,
          current:after
        });
      }
      if(savedProject&&after){
        if(after.netProfit<0){
          addNotification(
            text('تحذير: مشروع خاسر','Warning: loss project'),
            `${savedProject.name}: ${money(after.netProfit)}`,
            'finance',
            {type:'financial-loss',priority:'urgent',projectId:savedProject.id||''}
          );
        }
        if(after.outstanding>0&&savedProject.paymentDueDate&&new Date(savedProject.paymentDueDate+'T23:59:59')<new Date()){
          addNotification(
            text('دفعة مشروع متأخرة','Overdue project payment'),
            `${savedProject.name}: ${money(after.outstanding)}`,
            'finance',
            {type:'payment-overdue',priority:'urgent',projectId:savedProject.id||''}
          );
        }
      }
      scheduleCloudSave();
    }
    return result;
  };

  window.generateFinancialNotifications=function(){
    const now=new Date();
    projects.forEach(project=>{
      const f=calculateProjectFinancials(project);
      const fingerprint=[f.netProfit,f.outstanding,project.paymentDueDate||''].join('-');
      if(f.isLoss){
        const key=`financial-loss-${project.id||project.name}-${fingerprint}`;
        if(!notifications.some(item=>item.key===key)){
          notifications.unshift({id:key,key,title:text('تحذير مشروع خاسر','Loss project warning'),message:`${project.name}: ${money(f.netProfit)}`,target:'finance',type:'financial-loss',priority:'urgent',read:false,createdAt:new Date().toISOString()});
        }
      }
      if(f.outstanding>0&&project.paymentDueDate&&new Date(project.paymentDueDate+'T23:59:59')<now){
        const key=`payment-overdue-${project.id||project.name}-${fingerprint}`;
        if(!notifications.some(item=>item.key===key)){
          notifications.unshift({id:key,key,title:text('دفعة متأخرة','Overdue payment'),message:`${project.name}: ${money(f.outstanding)}`,target:'finance',type:'payment-overdue',priority:'urgent',read:false,createdAt:new Date().toISOString()});
        }
      }
    });
    notifications=notifications.slice(0,300);
    persistProfessionalState();
  };

  const baseRenderNotifications=window.renderNotifications;
  window.renderNotifications=function(){
    window.generateFinancialNotifications();
    return baseRenderNotifications.apply(this,arguments);
  };

  const baseWorkspace=window.renderProjectWorkspacePage;
  window.renderProjectWorkspacePage=function(index,options){
    const result=baseWorkspace.call(this,index,options);
    const project=projects[index];
    const workspace=document.querySelector('#projectWorkspaceContent .project-workspace');
    if(!project||!workspace)return result;
    const f=calculateProjectFinancials(project);
    const status=paymentStatus(f);
    const banner=document.createElement('div');
    banner.className=`project-financial-health ${f.isLoss?'loss':'profit'} payment-${status.key}`;
    banner.innerHTML=`<div><span class="eyebrow">${text('الحالة المالية','Financial health')}</span><b>${f.isLoss?text('المشروع خاسر','Project is at a loss'):text('المشروع رابح','Project is profitable')}</b><small>${status.label}</small></div><div><small>${text('صافي الربح','Net profit')}</small><strong>${money(f.netProfit)}</strong></div><div><small>${text('المتبقي','Outstanding')}</small><strong>${money(f.outstanding)}</strong></div>`;
    const head=workspace.querySelector('.workspace-head');
    if(head)head.insertAdjacentElement('afterend',banner);
    return result;
  };
})();