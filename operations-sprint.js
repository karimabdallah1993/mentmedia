(function(){
  'use strict';

  const text = (ar,en) => currentLang==='ar'?ar:en;

  function portfolioFinancials(){
    const rows=projects.map(project=>({project,financials:calculateProjectFinancials(project)}));
    return {
      rows,
      totalInvoice:rows.reduce((sum,row)=>sum+row.financials.totalInvoice,0),
      revenueBeforeVat:rows.reduce((sum,row)=>sum+row.financials.revenueBeforeVat,0),
      vat:rows.reduce((sum,row)=>sum+row.financials.vat,0),
      paid:rows.reduce((sum,row)=>sum+row.financials.paidAmount,0),
      cost:rows.reduce((sum,row)=>sum+row.financials.actualCost,0),
      netProfit:rows.reduce((sum,row)=>sum+row.financials.netProfit,0),
      losses:rows.filter(row=>row.financials.isLoss)
    };
  }

  function paymentStatus(financials){
    const total=Number(financials.totalInvoice||0);
    const paid=Number(financials.paidAmount||0);
    if(total<=0)return {key:'not-invoiced',label:text('غير مفوتر','Not invoiced')};
    if(paid<=0)return {key:'unpaid',label:text('لم يتم الاستلام','Not received')};
    if(paid<total)return {key:'partial',label:text('استلام جزئي','Partial')};
    return {key:'paid',label:text('تم الاستلام بالكامل','Paid in Full')};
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
    const attention=portfolio.rows
      .filter(row=>paymentStatus(row.financials).key!=='paid'||row.financials.isLoss)
      .sort((a,b)=>Number(b.financials.totalInvoice||0)-Number(a.financials.totalInvoice||0))
      .slice(0,8);

    host.innerHTML=`
      <div class="finance-overview-head">
        <div><span class="eyebrow">${text('المركز المالي','Finance command center')}</span><h2>${text('نظرة مالية موحدة','Unified financial overview')}</h2><p>${text('الفواتير والتحصيل والتكلفة والربح من نفس معادلات المشروعات.','Invoices, collections, costs and profit from one calculation source.')}</p></div>
        <span class="finance-health ${portfolio.losses.length?'has-loss':'healthy'}">${portfolio.losses.length?text(`${portfolio.losses.length} مشروع خاسر`,`${portfolio.losses.length} loss project(s)`):text('المحفظة رابحة','Portfolio profitable')}</span>
      </div>
      <div class="finance-kpi-grid">
        <div><small>${text('إجمالي الفواتير','Total invoices')}</small><b>${money(portfolio.totalInvoice)}</b></div>
        <div><small>${text('المبلغ المستلم','Paid Amount')}</small><b>${money(portfolio.paid)}</b></div>
        <div><small>${text('الإيراد قبل الضريبة','Revenue before VAT')}</small><b>${money(portfolio.revenueBeforeVat)}</b></div>
        <div><small>${text('تكلفة التنفيذ','Execution cost')}</small><b>${money(portfolio.cost)}</b></div>
        <div class="${portfolio.netProfit<0?'finance-loss':'finance-profit'}"><small>${text('صافي الربح','Net profit')}</small><b>${money(portfolio.netProfit)}</b><span>${Math.round(margin)}%</span></div>
        <div><small>${text('ضريبة القيمة المضافة','VAT liability')}</small><b>${money(portfolio.vat)}</b></div>
      </div>
      <article class="finance-exposure">
        <div class="section-heading"><div><span class="eyebrow">${text('متابعة','Attention')}</span><h3>${text('مشروعات تحتاج متابعة مالية','Projects needing financial attention')}</h3></div></div>
        ${attention.map(row=>{
          const status=paymentStatus(row.financials);
          const index=projects.indexOf(row.project);
          return `<button class="finance-exposure-row" type="button" onclick="openProjectDetails(${index})"><span><b>${escapeHtml(row.project.name||'Project')}</b><small>${escapeHtml(row.project.client||'Client')} · ${status.label}</small></span><span><strong>${money(row.financials.paidAmount)}</strong><small>${text('من','of')} ${money(row.financials.totalInvoice)}</small></span>${row.financials.isLoss?`<em>${text('خسارة','Loss')} ${money(Math.abs(row.financials.netProfit))}</em>`:''}<i>→</i></button>`;
        }).join('')||`<div class="empty-state">${text('لا توجد مخاطر مالية حالياً.','No financial risks at the moment.')}</div>`}
      </article>`;
  }

  function removeOutstandingFromRenderedUi(){
    document.querySelectorAll('#dashboardExtras .mini-kpi-grid > div, #projectOverviewKpis > article, #completedProjectOverviewKpis > article, #projectDetailsContent [class*="financial"]').forEach(node=>{
      const label=(node.textContent||'').toLowerCase();
      if(label.includes('outstanding')||label.includes('uncollected')||label.includes('مستحق')||label.includes('لم تُحصّل')||label.includes('المتبقي'))node.remove();
    });
  }

  function replaceWorkspaceMetric(root,oldLabels,newLabel,newValue){
    const targets=[...root.querySelectorAll('small,span,label,p,div')].filter(node=>{
      if(node.children.length)return false;
      const value=(node.textContent||'').trim().toLowerCase();
      return oldLabels.some(label=>value===label.toLowerCase());
    });
    targets.forEach(labelNode=>{
      let row=labelNode.parentElement;
      while(row&&row!==root&&!row.querySelector('b,strong'))row=row.parentElement;
      if(!row||row===root)return;
      labelNode.textContent=newLabel;
      const valueNode=row.querySelector('b,strong');
      if(valueNode)valueNode.textContent=newValue;
    });
  }

  function normalizeProjectWorkspaceFinance(project){
    const root=document.getElementById('projectWorkspaceContent');
    if(!root||!project)return;
    const f=calculateProjectFinancials(project);
    const status=paymentStatus(f);

    replaceWorkspaceMetric(root,['Remaining','المتبقي'],text('المبلغ المستلم','Paid Amount'),money(f.paidAmount));
    replaceWorkspaceMetric(root,['Outstanding','المبالغ المستحقة','المستحق'],text('حالة الدفع','Payment Status'),status.label);
    replaceWorkspaceMetric(root,['Actual Cost','التكلفة الفعلية'],text('تكلفة التنفيذ','Execution Cost'),money(f.actualCost));

    root.querySelectorAll('*').forEach(node=>{
      if(node.children.length)return;
      const value=(node.textContent||'').trim().toLowerCase();
      if(['remaining','outstanding','المتبقي','المبالغ المستحقة','المستحق'].includes(value))node.remove();
    });

    const financePanel=[...root.querySelectorAll('section,article,div')].find(node=>{
      const value=(node.textContent||'').toLowerCase();
      return value.includes('base revenue')&&value.includes('net profit');
    });
    if(financePanel&&!financePanel.querySelector('[data-payment-due-date]')){
      const due=document.createElement('div');
      due.dataset.paymentDueDate='true';
      due.className='project-payment-due-row';
      due.innerHTML=`<small>${text('تاريخ استحقاق الدفع','Payment Due Date')}</small><strong>${project.paymentDueDate?escapeHtml(formatDate(project.paymentDueDate)):text('غير محدد','Not set')}</strong>`;
      financePanel.appendChild(due);
    }
  }

  const baseRenderFinance=window.renderFinance;
  window.renderFinance=function(){
    if(typeof baseRenderFinance==='function')baseRenderFinance.apply(this,arguments);
    renderFinanceOverview();
    removeOutstandingFromRenderedUi();
  };

  const baseRenderDashboard=window.renderDashboard;
  window.renderDashboard=function(){
    const result=typeof baseRenderDashboard==='function'?baseRenderDashboard.apply(this,arguments):undefined;
    removeOutstandingFromRenderedUi();
    return result;
  };

  const baseRenderProjects=window.renderProjects;
  window.renderProjects=function(){
    const result=typeof baseRenderProjects==='function'?baseRenderProjects.apply(this,arguments):undefined;
    removeOutstandingFromRenderedUi();
    return result;
  };

  const baseRenderCompletedProjects=window.renderCompletedProjects;
  window.renderCompletedProjects=function(){
    const result=typeof baseRenderCompletedProjects==='function'?baseRenderCompletedProjects.apply(this,arguments):undefined;
    removeOutstandingFromRenderedUi();
    return result;
  };

  const baseRenderWork=window.renderWork;
  window.renderWork=function(){
    const result=typeof baseRenderWork==='function'?baseRenderWork.apply(this,arguments):undefined;
    removeOutstandingFromRenderedUi();
    return result;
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
      paymentDueDate:project.paymentDueDate||'',
      actualCost:f.actualCost,
      netProfit:f.netProfit
    };
  }

  function changedFinancialFields(before,after){
    if(!after)return [];
    return Object.keys(after).filter(key=>String(before?.[key]??'')!==String(after[key]??''));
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
      if(savedProject&&after)window.generateFinancialNotifications();
      scheduleCloudSave();
    }
    return result;
  };

  window.generateFinancialNotifications=function(){
    const now=new Date();
    projects.forEach(project=>{
      const f=calculateProjectFinancials(project);
      const status=paymentStatus(f);
      const fingerprint=[f.netProfit,f.paidAmount,f.totalInvoice,project.paymentDueDate||''].join('-');
      if(f.isLoss){
        const key=`financial-loss-${project.id||project.name}-${fingerprint}`;
        if(!notifications.some(item=>item.key===key)){
          notifications.unshift({id:key,key,title:text('تحذير مشروع خاسر','Loss project warning'),message:`${project.name}: ${money(f.netProfit)}`,target:permission().finance?'finance':'projects',type:'financial-loss',priority:'urgent',read:false,createdAt:new Date().toISOString()});
        }
      }
      if(status.key!=='paid'&&project.paymentDueDate&&new Date(project.paymentDueDate+'T23:59:59')<now){
        const key=`payment-overdue-${project.id||project.name}-${fingerprint}`;
        if(!notifications.some(item=>item.key===key)){
          notifications.unshift({id:key,key,title:text('موعد التحصيل متأخر','Payment due date passed'),message:`${project.name}: ${status.label}`,target:permission().finance?'finance':'projects',type:'payment-overdue',priority:'urgent',read:false,createdAt:new Date().toISOString()});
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
    workspace.querySelectorAll('.project-financial-health').forEach(node=>node.remove());
    const banner=document.createElement('div');
    banner.className=`project-financial-health ${f.isLoss?'loss':'profit'} payment-${status.key}`;
    banner.innerHTML=`<div><span class="eyebrow">${text('الحالة المالية','Financial health')}</span><b>${f.isLoss?text('المشروع خاسر','Project is at a loss'):text('المشروع رابح','Project is profitable')}</b><small>${status.label}</small></div><div><small>${text('صافي الربح','Net profit')}</small><strong>${money(f.netProfit)}</strong></div><div><small>${text('المبلغ المستلم','Paid Amount')}</small><strong>${money(f.paidAmount)}</strong><small>${text('من','of')} ${money(f.totalInvoice)}</small></div>`;
    const head=workspace.querySelector('.workspace-head');
    if(head)head.insertAdjacentElement('afterend',banner);
    normalizeProjectWorkspaceFinance(project);
    removeOutstandingFromRenderedUi();
    requestAnimationFrame(()=>normalizeProjectWorkspaceFinance(project));
    return result;
  };
})();