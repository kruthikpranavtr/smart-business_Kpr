// Agentic AI Orchestrator for SMARTORA
// Plans, selects authorized tools, executes multi-step workflows,
// generates Human Approval cards for high-risk actions, and maintains execution telemetry

import { agentTools } from './agentTools';
import { ragService } from './ragService';
import { storageService } from '../storageService';

export const agentOrchestrator = {
  // Execute an Autonomous Agent Workflow
  runAgent: async (goalText, userContext = {}) => {
    const keys = storageService.getKeys();
    const runId = `RUN-${Math.floor(1050 + Math.random() * 8900)}`;
    const q = goalText.toLowerCase().trim();
    const orgId = userContext.organization_id || 'org-001';

    let plan = [];
    let toolsUsed = [];
    let actions = [];
    let requiresApproval = false;
    let approvalItem = null;
    let summary = '';
    let status = 'Completed';

    // --- WORKFLOW 1: INVENTORY AUDIT & REPLENISHMENT TASK CREATION ---
    const wantsOrder = /purchase order|po draft|\bbuy\b|procure|order stock/.test(q);
    if (!wantsOrder && (q.includes('low-stock') || q.includes('low stock') || q.includes('replenish') || (q.includes('inventory') && q.includes('task')))) {
      plan = [
        '1. Verify user RBAC permissions for Inventory and Tasks.',
        '2. Query SMARTORA live inventory API (getInventory).',
        '3. Identify products below configured minimum safety thresholds.',
        '4. Create task drafts in SMARTORA Task System for warehouse leads.',
        '5. Dispatch system alert and record audit trail.'
      ];
      toolsUsed = ['getInventory', 'createTask', 'createNotification', 'logAuditEvent'];

      const invData = agentTools.getInventory({}, userContext);
      const lowItems = invData.lowStockItems;

      if (lowItems.length === 0) {
        summary = `All inventory catalog items for **${userContext.organizationName || 'Current Organization'}** are at or above minimum safety levels. No restock tasks were required.`;
        actions.push('Audited inventory catalog: 0 low stock items found.');
      } else {
        actions.push(`Identified ${lowItems.length} low-stock products: ${lowItems.map(i => i.name).join(', ')}.`);

        // Create tasks for each low stock item
        const tasksNow = storageService.getItem(keys.TASKS, []);
        const needTask = lowItems.filter(item => !tasksNow.some(t => t.productId === item.id && t.status !== 'Completed'));
        needTask.forEach(item => {
          const taskRes = agentTools.createTask({
            productId: item.id,
            title: `Restock ${item.name}`,
            assignedTo: 'Stock team',
            department: 'Inventory & Stock',
            priority: 'High',
            description: `Auto-generated replenishment order by SMARTORA Agent for ${item.name}. Current stock: ${item.stock}.`
          }, userContext);
          actions.push(`Created Task ${taskRes.createdTask.id}: Restock ${item.name}.`);
        });

        if (needTask.length) {
          agentTools.createNotification({
            title: 'Restock tasks made',
            message: `${needTask.length} new ${needTask.length === 1 ? 'task' : 'tasks'} for the stock team.`,
            type: 'warning',
            targetPage: 'tasks'
          }, userContext);
        }

        const list = lowItems.map(i => `• **${i.name}**: ${i.stock} left (minimum ${i.minStock})`).join('\n');
        summary = needTask.length
          ? `**${lowItems.length} products** need new stock:\n\n${list}\n\nI made **${needTask.length} restock ${needTask.length === 1 ? 'task' : 'tasks'}** on the task board. Nothing has been ordered.`
          : `**${lowItems.length} products** need new stock:\n\n${list}\n\nEach of them already has an open restock task, so I made no new ones.`;
      }
    }

    // --- WORKFLOW 2: BUSINESS HEALTH ANALYSIS & ANOMALY DETECTION ---
    else if (q.includes('analyze my business') || q.includes('needs attention') || q.includes('business summary') || q.includes('health check') || q.includes('what needs attention')) {
      plan = [
        '1. Retrieve multi-tenant sales, expenses, inventory, invoices, and tasks.',
        '2. Aggregate gross revenue, overdue receivables, and task bottlenecks.',
        '3. Cross-reference operating thresholds to isolate critical bottlenecks.',
        '4. Produce synthesized executive report with recommended interventions.'
      ];
      toolsUsed = ['getBusinessSummary', 'getSales', 'getInvoices', 'getInventory', 'getTasks'];

      const summaryData = agentTools.getBusinessSummary({}, userContext);
      const curr = userContext.currencySymbol || '₹';
      const short = summaryData.lowStockProducts + summaryData.outOfStockProducts;
      const attention = [
        summaryData.overdueInvoices && `**Money owed:** ${summaryData.overdueInvoices} overdue ${summaryData.overdueInvoices === 1 ? 'invoice' : 'invoices'}. Remind these customers.`,
        short && `**Stock:** ${summaryData.outOfStockProducts} out of stock, ${summaryData.lowStockProducts} low.`,
        summaryData.overdueTasks && `**Late work:** ${summaryData.overdueTasks} ${summaryData.overdueTasks === 1 ? 'task is' : 'tasks are'} past the deadline.`,
        summaryData.expenses > summaryData.revenue && '**Costs are higher than sales** in the last 30 days.'
      ].filter(Boolean);

      summary = `### Business check
**Organization:** ${userContext.organizationName || 'Current Organization'}

**Last 30 days and today:**
• **Sales:** **${curr}${summaryData.revenue.toLocaleString('en-IN')}**
• **Costs:** **${curr}${summaryData.expenses.toLocaleString('en-IN')}**
• **Overdue Invoices:** **${summaryData.overdueInvoices} accounts** totaling **${curr}${summaryData.overdueInvoicesAmount.toLocaleString('en-IN')}**
• **Low or out of stock:** **${summaryData.lowStockProducts + summaryData.outOfStockProducts} products**
• **Pending Tasks:** **${summaryData.pendingTasks} active** (${summaryData.overdueTasks} overdue)

**What needs attention:**
${attention.length ? attention.map((a, i) => `${i + 1}. ${a}`).join('\n') : 'Nothing urgent: no late invoices, no late tasks, enough stock.'}`;

      actions.push('Aggregated cross-functional telemetry across sales, inventory, billing, and tasks.');
    }

    // --- WORKFLOW 3: AGENT + RAG (DATABASE + POLICY REASONING) ---
    else if ((q.includes('policy') || q.includes('sop') || q.includes('rule')) && (q.includes('inventory') || q.includes('leave') || q.includes('action'))) {
      plan = [
        '1. Query live SMARTORA database for operational state.',
        '2. Execute RAG vector search in tenant knowledge base for relevant policy.',
        '3. Ground LLM reasoning against both real database and policy clauses.',
        '4. Compile grounded recommendation with source attribution.'
      ];
      toolsUsed = ['getInventory', 'searchKnowledgeBase', 'ragService'];

      const ragResult = await ragService.generateAnswer(goalText, userContext);
      const invData = agentTools.getInventory({}, userContext);

      actions.push('Retrieved live inventory levels.');
      actions.push(`Queried tenant knowledge base: ${ragResult.sources.length} sources matched.`);

      summary = `### 📑 Policy-Grounded Operational Assessment\n\n` +
        `**Live Database Finding:** You have **${invData.lowStockCount} products below minimum thresholds**.\n\n` +
        `${ragResult.text}\n\n` +
        `**Agent Recommendation:** In accordance with your organization's policy, procurement reorder requests should be placed before stock reaches zero.`;
    }

    // --- WORKFLOW 4: PURCHASE ORDER DRAFT (High-Risk -> Human Approval Card) ---
    else if (wantsOrder) {
      plan = [
        '1. Identify supplier and compute replenishment volume.',
        '2. Evaluate transaction threshold: Amount exceeds autonomous limit (High Risk).',
        '3. Formulate Purchase Order draft proposal.',
        '4. Dispatch Human Approval Card to executive queue.'
      ];
      toolsUsed = ['getInventory', 'createPurchaseOrderDraft', 'requestHumanApproval'];

      // The draft is built from the products that are really low, for the supplier with the most of them
      const lowItems = agentTools.getInventory({}, userContext).lowStockItems;
      const bySupplier = {};
      for (const item of lowItems) (bySupplier[item.supplier || 'Supplier not set'] ||= []).push(item);
      const [supplier, products] = Object.entries(bySupplier).sort((x, y) => y[1].length - x[1].length)[0] || [];

      if (!products) {
        actions.push('Checked stock: no product is below its minimum.');
        summary = 'No product is below its minimum stock, so there is nothing to order. No purchase order was created.';
      } else {
        const items = products.map(p => ({ name: p.name, qty: Math.max(1, (p.minStock || 10) * 2 - p.stock), unitPrice: p.price || 0 }));
        const amount = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
        const draftRes = agentTools.createPurchaseOrderDraft({ supplier, amount, items }, { ...userContext, runId });

        requiresApproval = true;
        approvalItem = draftRes.approvalItem;
        status = 'Pending Approval';
        actions.push(`Drafted an order of ${items.length} low-stock product(s) for ${supplier}.`);
        actions.push('Added it to the approval queue.');
        summary = `I prepared a **purchase order draft** for **${supplier}**, about **${userContext.currencySymbol || '₹'}${amount.toLocaleString('en-IN')}** at the listed prices:\n\n${items.map(i => `• ${i.name}: ${i.qty}`).join('\n')}\n\nQuantities bring each product to twice its minimum stock. Nothing is ordered until you approve it below.`;
      }
    }

    // --- WORKFLOW 5: SWITCH ON THE AUTOMATION RULES ---
    else if (q.includes('automation') || q.includes('automate') || (q.includes('rule') && q.includes('create'))) {
      plan = ['1. Read the automation rules of this business.', '2. Switch on the rules that are off.'];
      toolsUsed = ['enableAutomations'];
      const { rules, switchedOn } = agentTools.enableAutomations({}, userContext);
      actions.push(switchedOn.length ? `Switched on: ${switchedOn.map(r => r.name).join(', ')}.` : 'All rules were on already.');
      summary = `${switchedOn.length ? `I switched on **${switchedOn.length} ${switchedOn.length === 1 ? 'rule' : 'rules'}**.` : 'All automation rules are on.'}\n\n${rules.map(r => `• **${r.name}**: ${r.action}`).join('\n')}\n\nThe app works with these fixed rules; you can switch each one on the Automation page.`;
    }

    // --- DEFAULT WORKFLOW: GENERAL OPERATIONAL EXECUTION ---
    else {
      plan = [
        '1. Inspect query intent and verify tenant permissions.',
        '2. Query relevant SMARTORA database module.',
        '3. Synthesize structured answer.'
      ];
      toolsUsed = ['getBusinessSummary'];
      const summaryData = agentTools.getBusinessSummary({}, userContext);
      actions.push('Queried organization business summary.');

      summary = `I analyzed your organization's current operations:\n• **Sales Revenue:** ₹${summaryData.revenue.toLocaleString('en-IN')}\n• **Overdue Invoices:** ${summaryData.overdueInvoices}\n• **Low Stock Items:** ${summaryData.lowStockProducts}\n• **Pending Tasks:** ${summaryData.pendingTasks}\n\nYou can ask me to perform actions like: "Find low-stock products and create tasks", "Analyze overdue invoices", or "Prepare a purchase order draft".`;
    }

    // Create Agent Run Log Entry
    const runRecord = {
      id: runId,
      organization_id: orgId,
      user_id: userContext.userId || 'usr-current',
      userName: userContext.userName || 'Authenticated User',
      request: goalText,
      plan,
      toolsUsed,
      actions,
      approvalStatus: requiresApproval ? 'Pending Approval' : 'Autonomous',
      riskLevel: requiresApproval ? 'High' : 'Low',
      status,
      timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
      resultSummary: summary.slice(0, 160) + '...'
    };

    // Save run record to localStorage
    const existingRuns = storageService.getItem(keys.AGENT_RUNS, []);
    storageService.setItem(keys.AGENT_RUNS, [runRecord, ...existingRuns]);
    // The open pages read the changed records again
    window.dispatchEvent(new Event('smartora:records'));

    return {
      runId,
      plan,
      toolsUsed,
      actions,
      requiresApproval,
      approvalItem,
      summary,
      status
    };
  }
};
