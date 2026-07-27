(function(){
  'use strict';

  const text=(ar,en)=>currentLang==='ar'?ar:en;

  function projectLedger(project){
    const f=calculateProjectFinancials(project||{});
    const totalInvoice=Number(f.totalInvoice||0);
    const mediaPaidAmount=Number(f.paidAmount||0);
    const executionCost=Number(f.actualCost||0);
    const vat=Number(f.vat||0);
    const companyAccountBalance=totalInvoice-mediaPaidAmount;
    const companyAvailableAfterVat=companyAccountBalance-vat;
    const mediaNetBalance=mediaPaidAmount-executionCost;
    return {
      ...f,
      totalInvoice,
      clientCollected:totalInvoice,
      mediaPaidAmount,
      executionCost,
      vat,
      companyAccountBalance,
      companyAvailableAfterVat,
      mediaNetBalance,
      clientPaymentStatus:totalInvoice>0?text('مدفوع بالكامل','Paid in Full'):text('غير مفوتر','Not invoiced')
    };
  }

  window.getProjectLedger=projectLedger;

  function portfolioLedger(){
    const rows=projects.map(project=>({project,ledger:projectLedger(project)}));
    const sum=key=>rows.reduce((total,row)=>total+Number(row.ledger[key]||0),0);
    return {
      rows,
      totalInvoice:sum('totalInvoice'),
      clientCollected:sum('clientCollected'),
      mediaPaidAmount:sum('mediaPaidAmount'),
      companyAccountBalance:sum('companyAccountBalance'),
      companyAvailableAfterVat:sum('companyAvailableAfterVat'),
      executionCost:sum('executionCost'),
      mediaNetBalance:sum('mediaNetBalance'),
      vat:sum('vat')
    };
  }

  function metric(label,value,extraClass=''){
    return `<div class="${extraClass}"><small>${label}</small><b>${money(value)}</b></div>`;
  }

  function renderCompanyFinanceOverview(){
    const section=document.getElementById('finance');
    if(!section)return;
    let host=document.getElementById('financeOverview');
    if(!host){
      host=document.createElement('div');
      host.id='financeOverview';
      host.className='finance-overview';
      section.prepend(host);
    }
    const p=portfolioLedger();
    host.innerHTML=`
      <div class="finance-overview-head">
        <div><span class="eyebrow">${text('النظام المالي','Financial system')}</span><h2>${text('حساب الشركة وتحويلات الميديا','Company account & media transfers')}</h2><p>${text('العميل يسدد إجمالي الفاتورة، ويتم تسجيل المبلغ المحول للميديا والتكلفة بشكل منفصل.','The client pays the full invoice. Media transfers and execution costs are tracked separately.')}</p></div>
        <span class="finance-health healthy">${text('تحصيل العميل: مدفوع بالكامل','Client collection: Paid in Full')}</span>
      </div>
      <div class="finance-kpi-grid">
        ${metric(text('إجمالي الفواتير','Total Invoices'),p.totalInvoice)}
        ${metric(text('المحصل من العملاء','Collected from Clients'),p.clientCollected)}
        ${metric(text('المحول للميديا','Paid to Media'),p.mediaPaidAmount)}
        ${metric(text('رصيد حساب الشركة','Company Account Balance'),p.companyAccountBalance,'finance-profit')}
        ${metric(text('تكلفة التنفيذ','Execution Cost'),p.executionCost)}
        ${metric(text('صافي رصيد الميديا','Media Net Balance'),p.mediaNetBalance,p.mediaNetBalance<0?'finance-loss':'finance-profit')}
        ${metric(text('ضريبة القيمة المضافة','VAT Liability'),p.vat)}
        ${metric(text('المتاح للشركة بعد الضريبة','Company Available After VAT'),p.companyAvailableAfterVat,p.companyAvailableAfterVat<0?'finance-loss':'')}
      </div>
      <article class="finance-exposure">
        <div class="section-heading"><div><span class="eyebrow">${text('تفاصيل المشروعات','Project breakdown')}</span><h3>${text('توزيع قيمة كل مشروع','How each project is distributed')}</h3></div></div>
        ${p.rows.map(row=>{
          const l=row.ledger;
          const index=projects.indexOf(row.project);
          return `<button class="finance-exposure-row" type="button" onclick="openProjectDetails(${index})"><span><b>${escapeHtml(row.project.name||'Project')}</b><small>${escapeHtml(row.project.client||'Client')} · ${l.clientPaymentStatus}</small></span><span><strong>${money(l.companyAccountBalance)}</strong><small>${text('رصيد الشركة','company balance')}</small></span><em>${text('الميديا','Media')} ${money(l.mediaPaidAmount)}</em><i>→</i></button>`;
        }).join('')||`<div class="empty-state">${text('لا توجد مشروعات بعد.','No projects yet.')}</div>`}
      </article>`;
  }

  function renderCompanyDashboardFinance(){
    const host=document.getElementById('financial');
    if(!host)return;
    const p=portfolioLedger();
    host.innerHTML=`<div class="finance-grid-mini">
      ${metric(text('إجمالي الفواتير','Total Invoices'),p.totalInvoice)}
      ${metric(text('المحصل من العملاء','Collected'),p.clientCollected)}
      ${metric(text('المحول للميديا','Paid to Media'),p.mediaPaidAmount)}
      ${metric(text('رصيد حساب الشركة','Company Balance'),p.companyAccountBalance)}
      ${metric(text('تكلفة التنفيذ','Execution Cost'),p.executionCost)}
      ${metric(text('صافي رصيد الميديا','Media Net'),p.mediaNetBalance)}
    </div>`;

    const extras=document.getElementById('dashboardExtras');
    if(extras){
      extras.querySelectorAll('.mini-kpi-grid > div').forEach(node=>{
        const value=(node.textContent||'').toLowerCase();
        if(value.includes('outstanding')||value.includes('uncollected')||value.includes('مستحق')||value.includes('لم تُحصّل'))node.remove();
      });
    }
  }

  function replaceMetric(root,labels,newLabel,newValue){
    if(!root)return;
    [...root.querySelectorAll('small,span,label,p,div')].filter(node=>{
      if(node.children.length)return false;
      const value=(node.textContent||'').trim().toLowerCase();
      return labels.some(label=>value===label.toLowerCase());
    }).forEach(labelNode=>{
      let row=labelNode.parentElement;
      while(row&&row!==root&&!row.querySelector('b,strong'))row=row.parentElement;
      if(!row||row===root)return;
      labelNode.textContent=newLabel;
      const valueNode=row.querySelector('b,strong');
      if(valueNode)valueNode.textContent=newValue;
    });
  }

  function normalizeProjectWorkspace(project){
    const root=document.getElementById('projectWorkspaceContent');
    if(!root||!project)return;
    const l=projectLedger(project);

    replaceMetric(root,['Remaining','Outstanding','المتبقي','المبالغ المستحقة','المستحق'],text('رصيد حساب الشركة','Company Account Balance'),money(l.companyAccountBalance));
    replaceMetric(root,['Paid Amount','المبلغ المستلم'],text('المحول للميديا','Paid to Media'),money(l.mediaPaidAmount));
    replaceMetric(root,['Actual Cost','التكلفة الفعلية'],text('تكلفة التنفيذ','Execution Cost'),money(l.executionCost));
    replaceMetric(root,['Net Profit','صافي الربح'],text('صافي رصيد الميديا','Media Net Balance'),money(l.mediaNetBalance));

    root.querySelectorAll('[data-company-ledger]').forEach(node=>node.remove());
    const head=root.querySelector('.workspace-head')||root.firstElementChild;
    const panel=document.createElement('div');
    panel.dataset.companyLedger='true';
    panel.className='project-financial-health profit payment-paid';
    panel.innerHTML=`
      <div><span class="eyebrow">${text('تحصيل العميل','Client Payment')}</span><b>${l.clientPaymentStatus}</b><small>${text('تم تحصيل إجمالي الفاتورة','Full invoice collected')}</small></div>
      <div><small>${text('إجمالي الفاتورة','Total Invoice')}</small><strong>${money(l.totalInvoice)}</strong></div>
      <div><small>${text('المحول للميديا','Paid to Media')}</small><strong>${money(l.mediaPaidAmount)}</strong></div>
      <div><small>${text('رصيد حساب الشركة','Company Account Balance')}</small><strong>${money(l.companyAccountBalance)}</strong></div>
      <div><small>${text('تكلفة التنفيذ','Execution Cost')}</small><strong>${money(l.executionCost)}</strong></div>
      <div><small>${text('صافي رصيد الميديا','Media Net Balance')}</small><strong>${money(l.mediaNetBalance)}</strong></div>`;
    if(head)head.insertAdjacentElement('afterend',panel);

    const financePanel=[...root.querySelectorAll('section,article,div')].find(node=>{
      const value=(node.textContent||'').toLowerCase();
      return value.includes('base revenue')&&value.includes('vat');
    });
    if(financePanel&&!financePanel.querySelector('[data-company-available]')){
      const extra=document.createElement('div');
      extra.dataset.companyAvailable='true';
      extra.className='project-payment-due-row';
      extra.innerHTML=`<small>${text('المتاح للشركة بعد الضريبة','Company Available After VAT')}</small><strong>${money(l.companyAvailableAfterVat)}</strong>`;
      financePanel.appendChild(extra);
    }
  }

  function renameFinancialFormFields(root=document){
    root.querySelectorAll('label').forEach(label=>{
      const own=[...label.childNodes].find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent.trim());
      if(!own)return;
      const value=own.textContent.trim().toLowerCase();
      if(value==='paid amount'||value==='المبلغ المدفوع'||value==='المبلغ المستلم')own.textContent=text('المحول للميديا ','Paid to Media ');
      if(value==='actual cost'||value==='التكلفة الفعلية')own.textContent=text('تكلفة التنفيذ ','Execution Cost ');
    });
  }

  const baseRenderFinance=window.renderFinance;
  window.renderFinance=function(){
    if(typeof baseRenderFinance==='function')baseRenderFinance.apply(this,arguments);
    renderCompanyFinanceOverview();
  };

  const baseRenderDashboard=window.renderDashboard;
  window.renderDashboard=function(){
    const result=typeof baseRenderDashboard==='function'?baseRenderDashboard.apply(this,arguments):undefined;
    renderCompanyDashboardFinance();
    return result;
  };

  const baseWorkspace=window.renderProjectWorkspacePage;
  window.renderProjectWorkspacePage=function(index,options){
    const result=baseWorkspace.call(this,index,options);
    normalizeProjectWorkspace(projects[index]);
    return result;
  };

  const baseRenderProjects=window.renderProjects;
  window.renderProjects=function(){
    const result=typeof baseRenderProjects==='function'?baseRenderProjects.apply(this,arguments):undefined;
    const p=portfolioLedger();
    const overview=document.getElementById('projectOverviewKpis');
    if(overview&&permission().finance){
      overview.innerHTML=`
        <article class="project-overview-card project-kpi-blue"><span>◆</span><div><small>${text('المشروعات النشطة','Active Projects')}</small><b>${projects.filter(project=>!['Completed','Archived'].includes(project.status)).length}</b></div></article>
        <article class="project-overview-card project-kpi-green"><span>EGP</span><div><small>${text('إجمالي الفواتير','Total Invoices')}</small><b>${money(p.totalInvoice)}</b></div></article>
        <article class="project-overview-card project-kpi-yellow"><span>↗</span><div><small>${text('المحول للميديا','Paid to Media')}</small><b>${money(p.mediaPaidAmount)}</b></div></article>
        <article class="project-overview-card project-kpi-green"><span>▣</span><div><small>${text('رصيد حساب الشركة','Company Balance')}</small><b>${money(p.companyAccountBalance)}</b></div></article>`;
    }
    return result;
  };

  const observer=new MutationObserver(mutations=>{
    mutations.forEach(mutation=>mutation.addedNodes.forEach(node=>{
      if(node.nodeType===1)renameFinancialFormFields(node);
    }));
  });
  observer.observe(document.documentElement,{childList:true,subtree:true});
  renameFinancialFormFields();
})();
