(function(){
  'use strict';

  const text=(ar,en)=>currentLang==='ar'?ar:en;

  function projectLedger(project){
    const financials=calculateProjectFinancials(project||{});
    return {
      ...financials,
      departmentCost:Number(financials.departmentCost||0),
      clientPrice:Number(financials.clientPrice||0),
      companyPercent:Number(financials.companyPercent||financials.companyMarkupPercent||0),
      companyFee:Number(financials.companyFee||0),
      subtotalBeforeVat:Number(financials.subtotalBeforeVat||0),
      companyProfit:Number(financials.companyProfit||0),
      vat:Number(financials.vat||0),
      totalInvoice:Number(financials.totalInvoice||0)
    };
  }

  window.getProjectLedger=projectLedger;

  function portfolioLedger(){
    const rows=projects.map(project=>({project,ledger:projectLedger(project)}));
    const sum=key=>rows.reduce((total,row)=>total+Number(row.ledger[key]||0),0);
    const clientPrice=sum('clientPrice');
    const companyFee=sum('companyFee');
    const subtotalBeforeVat=sum('subtotalBeforeVat');
    const companyProfit=sum('companyProfit');
    return {
      rows,
      clientPrice,
      companyFee,
      subtotalBeforeVat,
      departmentCost:sum('departmentCost'),
      companyProfit,
      vat:sum('vat'),
      totalInvoice:sum('totalInvoice'),
      companyMargin:subtotalBeforeVat?companyProfit/subtotalBeforeVat*100:0,
      lossProjects:rows.filter(row=>row.ledger.isLoss).length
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
    const portfolio=portfolioLedger();
    host.innerHTML=`
      <div class="finance-overview-head">
        <div>
          <span class="eyebrow">${text('النظام المالي','Financial system')}</span>
          <h2>${text('سعر العميل ونسبة الشركة وتكلفة القسم','Client price, company percentage & department cost')}</h2>
          <p>${text('نسبة الشركة قيمة مستقلة تُضاف فوق سعر العميل، ثم تُحسب الضريبة. مكسب الشركة = سعر العميل + قيمة نسبة الشركة - تكلفة القسم، والضريبة لا تدخل في المكسب.','The company percentage is a separate fee added on top of the client price, then VAT is calculated. Company profit equals client price plus company fee minus department cost; VAT is excluded from profit.')}</p>
        </div>
        <span class="finance-health ${portfolio.lossProjects?'has-loss':'healthy'}">${portfolio.lossProjects?`⚠ ${portfolio.lossProjects} ${text('مشروع خاسر','loss projects')}`:text('الحسابات متوازنة','Financial model balanced')}</span>
      </div>
      <div class="finance-kpi-grid">
        ${metric(text('إجمالي أسعار العملاء','Total Client Prices'),portfolio.clientPrice)}
        ${metric(text('إجمالي قيمة نسبة الشركة','Total Company Fees'),portfolio.companyFee)}
        ${metric(text('الإجمالي قبل الضريبة','Subtotal Before VAT'),portfolio.subtotalBeforeVat)}
        ${metric(text('إجمالي تكلفة القسم','Total Department Cost'),portfolio.departmentCost)}
        ${metric(text('مكسب الشركة','Company Profit'),portfolio.companyProfit,portfolio.companyProfit<0?'finance-loss':'finance-profit')}
        ${metric(text('ضريبة القيمة المضافة','VAT Liability'),portfolio.vat)}
        ${metric(text('إجمالي فواتير العملاء','Total Client Invoices'),portfolio.totalInvoice)}
        <div><small>${text('هامش مكسب الشركة','Company Margin')}</small><b>${Math.round(portfolio.companyMargin)}%</b></div>
      </div>
      <article class="finance-exposure">
        <div class="section-heading"><div><span class="eyebrow">${text('تفاصيل المشروعات','Project breakdown')}</span><h3>${text('الحساب الموحد لكل مشروع','Unified calculation for every project')}</h3></div></div>
        ${portfolio.rows.map(row=>{
          const ledger=row.ledger;
          const index=projects.indexOf(row.project);
          return `<button class="finance-exposure-row ${ledger.isLoss?'loss-project':''}" type="button" onclick="openProjectDetails(${index})">
            <span><b>${escapeHtml(row.project.name||'Project')}</b><small>${escapeHtml(row.project.client||'Client')} · ${text('فاتورة العميل','Client invoice')} ${money(ledger.totalInvoice)}</small></span>
            <span><strong>${money(ledger.companyProfit)}</strong><small>${text('مكسب الشركة','company profit')}</small></span>
            <em>${text('نسبة الشركة','Company fee')} ${money(ledger.companyFee)} · ${text('تكلفة القسم','Department')} ${money(ledger.departmentCost)}</em><i>→</i>
          </button>`;
        }).join('')||`<div class="empty-state">${text('لا توجد مشروعات بعد.','No projects yet.')}</div>`}
      </article>`;
  }

  function renderCompanyDashboardFinance(){
    const host=document.getElementById('financial');
    if(!host)return;
    const portfolio=portfolioLedger();
    host.innerHTML=`<div class="finance-grid-mini">
      ${metric(text('أسعار العملاء','Client Prices'),portfolio.clientPrice)}
      ${metric(text('قيمة نسب الشركة','Company Fees'),portfolio.companyFee)}
      ${metric(text('تكلفة القسم','Department Cost'),portfolio.departmentCost)}
      ${metric(text('مكسب الشركة','Company Profit'),portfolio.companyProfit,portfolio.companyProfit<0?'finance-loss':'finance-profit')}
      ${metric('VAT',portfolio.vat)}
      ${metric(text('فواتير العملاء شامل الضريبة','Client Invoices incl. VAT'),portfolio.totalInvoice)}
    </div>`;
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
})();
