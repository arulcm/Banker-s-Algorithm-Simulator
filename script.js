document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const numProcessesInput = document.getElementById('num-processes');
    const numResourcesInput = document.getElementById('num-resources');
    const generateTablesBtn = document.getElementById('generate-tables-btn');
    
    const demoSafeBtn = document.getElementById('demo-safe-btn');
    const demoDeadlockBtn = document.getElementById('demo-deadlock-btn');
    
    const matricesContainer = document.getElementById('matrices-container');
    const allocationTableContainer = document.getElementById('allocation-table');
    const maxTableContainer = document.getElementById('max-table');
    const availableInputsContainer = document.getElementById('available-inputs');
    const calculateBtn = document.getElementById('calculate-btn');
    
    const resultsSection = document.getElementById('results-section');
    const needMatrixDisplay = document.getElementById('need-matrix-display');
    const statusDisplay = document.getElementById('status-display');
    const safeSequenceContainer = document.getElementById('safe-sequence-container');
    const safeSequenceDisplay = document.getElementById('safe-sequence-display');
    const stepByStep = document.getElementById('step-by-step');
    const executionLog = document.getElementById('execution-log');

    // Event Listeners
    generateTablesBtn.addEventListener('click', () => initializeTables());
    calculateBtn.addEventListener('click', calculateBankersAlgorithm);
    demoSafeBtn.addEventListener('click', loadSafeDemo);
    demoDeadlockBtn.addEventListener('click', loadDeadlockDemo);
    
    // Auto-Calculate Available Resources Button Listener
    document.addEventListener('click', (e) => {
        if (e.target.closest('#auto-calc-available-btn')) {
            calculateAvailableResources();
        }
    });

    // Toast Notification System
    function showToast(message, type = 'error') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        
        let icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
        
        toast.innerHTML = `${icon} <span>${message}</span>`;
        container.appendChild(toast);
        
        // Trigger reflow
        void toast.offsetWidth;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    function initializeTables(presetAlloc = null, presetMax = null, presetAvail = null) {
        let numProcesses = parseInt(numProcessesInput.value);
        let numResources = parseInt(numResourcesInput.value);

        if (numProcesses <= 0 || numResources <= 0 || numProcesses > 15 || numResources > 10) {
            showToast('Please enter valid inputs (Processes: 1-15, Resources: 1-10).');
            return;
        }

        // Generate Allocation Table
        allocationTableContainer.innerHTML = createMatrixHTML('alloc', numProcesses, numResources, presetAlloc);
        
        // Generate Max Table
        maxTableContainer.innerHTML = createMatrixHTML('max', numProcesses, numResources, presetMax);

        // Generate System Resource Inputs (Total & Available)
        let totalHTML = '';
        let availableHTML = '';
        for (let j = 0; j < numResources; j++) {
            let resName = String.fromCharCode(65 + j);
            let availVal = presetAvail ? presetAvail[j] : 0;
            
            // Calculate preset total if available is given
            let totalVal = 0;
            if (presetAlloc && presetAvail) {
                let allocSum = 0;
                for (let i = 0; i < numProcesses; i++) allocSum += presetAlloc[i][j];
                totalVal = allocSum + availVal;
            }

            totalHTML += `
                <div class="resource-item">
                    <span>${resName}</span>
                    <input type="number" id="total-${j}" class="matrix-input sync-resource" data-type="total" data-index="${j}" min="0" value="${totalVal}">
                </div>
            `;
            
            availableHTML += `
                <div class="resource-item">
                    <span>${resName}</span>
                    <input type="number" id="avail-${j}" class="matrix-input sync-resource" data-type="avail" data-index="${j}" min="0" value="${availVal}">
                </div>
            `;
        }
        document.getElementById('total-inputs').innerHTML = totalHTML;
        availableInputsContainer.innerHTML = availableHTML;

        // Add sync listeners
        document.querySelectorAll('.sync-resource').forEach(input => {
            input.addEventListener('input', (e) => {
                syncResources(e.target);
                // Show live update feedback
                e.target.classList.add('updating');
                setTimeout(() => e.target.classList.remove('updating'), 300);
            });
            input.addEventListener('change', (e) => syncResources(e.target));
        });
        
        // Also sync when allocation matrix changes
        document.querySelectorAll('input[id^="alloc-"]').forEach(input => {
            input.addEventListener('input', () => {
                for (let j = 0; j < numResources; j++) {
                    const totalInput = document.getElementById(`total-${j}`);
                    if (totalInput) {
                        syncResources(totalInput);
                    }
                }
            });
            input.addEventListener('change', () => {
                for (let j = 0; j < numResources; j++) {
                    const totalInput = document.getElementById(`total-${j}`);
                    if (totalInput) {
                        syncResources(totalInput);
                    }
                }
            });
        });

        // Animate showing matrices section
        matricesContainer.style.opacity = '0';
        matricesContainer.classList.remove('hidden');
        resultsSection.classList.add('hidden');
        
        setTimeout(() => {
            matricesContainer.style.transition = 'opacity 0.6s ease';
            matricesContainer.style.opacity = '1';
            matricesContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    }

    function syncResources(changedInput) {
        const numProcesses = parseInt(numProcessesInput.value);
        const index = changedInput.getAttribute('data-index');
        const isTotal = changedInput.getAttribute('data-type') === 'total';
        
        const totalInput = document.getElementById(`total-${index}`);
        const availInput = document.getElementById(`avail-${index}`);
        
        if (!totalInput || !availInput) return;

        // Calculate sum of allocations for this resource
        let allocSum = 0;
        for (let i = 0; i < numProcesses; i++) {
            const allocVal = parseInt(document.getElementById(`alloc-${i}-${index}`)?.value) || 0;
            allocSum += allocVal;
        }

        if (isTotal) {
            // Updated Total -> Calculate Available automatically
            const totalVal = parseInt(totalInput.value) || 0;
            const calculatedAvail = Math.max(0, totalVal - allocSum);
            availInput.value = calculatedAvail;
            
            // Visual feedback: highlight available field
            availInput.classList.add('updating');
            setTimeout(() => availInput.classList.remove('updating'), 300);
            
            // Color warning if available is critically low
            if (calculatedAvail === 0) {
                availInput.style.borderColor = '#f43f5e';
            } else if (calculatedAvail < allocSum * 0.2) {
                availInput.style.borderColor = '#ff6b6b';
            } else {
                availInput.style.borderColor = '';
            }
        } else {
            // Updated Available -> Calculate Total
            const availVal = parseInt(availInput.value) || 0;
            totalInput.value = availVal + allocSum;
        }
    }

    function calculateAvailableResources() {
        const numProcesses = parseInt(numProcessesInput.value);
        const numResources = parseInt(numResourcesInput.value);
        let allInputsFilled = true;
        let calculatedCount = 0;

        // Check if all total resources are filled
        for (let j = 0; j < numResources; j++) {
            const totalInput = document.getElementById(`total-${j}`);
            if (!totalInput || totalInput.value === '' || parseInt(totalInput.value) < 0) {
                allInputsFilled = false;
                break;
            }
        }

        if (!allInputsFilled) {
            showToast('⚠️ Please enter all Total Resource values (must be ≥ 0) before calculating available resources.');
            return;
        }

        // Calculate available resources for each type
        for (let j = 0; j < numResources; j++) {
            const totalVal = parseInt(document.getElementById(`total-${j}`).value) || 0;
            let allocSum = 0;

            // Sum all allocations for this resource type
            for (let i = 0; i < numProcesses; i++) {
                const allocVal = parseInt(document.getElementById(`alloc-${i}-${j}`)?.value) || 0;
                allocSum += allocVal;
            }

            if (allocSum > totalVal) {
                showToast(`Data Error: Total Resource ${String.fromCharCode(65 + j)} is smaller than the current allocations. The total must be at least the resources already allocated.`);
                return;
            }

            // Calculate available = total - allocated
            const availVal = Math.max(0, totalVal - allocSum);
            const availInput = document.getElementById(`avail-${j}`);
            if (availInput) {
                availInput.value = availVal;
                availInput.classList.add('updating');
                setTimeout(() => availInput.classList.remove('updating'), 300);
                calculatedCount++;
                
                // Visual feedback with color coding
                if (availVal === 0) {
                    availInput.style.borderColor = '#f43f5e';
                } else if (availVal < allocSum * 0.2) {
                    availInput.style.borderColor = '#ff6b6b';
                } else {
                    availInput.style.borderColor = '';
                }
            }
        }

        showToast(`✅ Available resources calculated! Formula: Available = Total - Sum(Allocations)`);
    }

    function createMatrixHTML(prefix, p, r, presetData) {
        let html = '<table class="matrix-table"><thead><tr><th>Process</th>';
        for (let j = 0; j < r; j++) {
            html += `<th>${String.fromCharCode(65 + j)}</th>`;
        }
        html += '</tr></thead><tbody>';

        for (let i = 0; i < p; i++) {
            html += `<tr><td><span class="process-label">P${i}</span></td>`;
            for (let j = 0; j < r; j++) {
                let val = presetData ? presetData[i][j] : 0;
                html += `<td><input type="number" id="${prefix}-${i}-${j}" class="matrix-input" min="0" value="${val}"></td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
        return html;
    }

    // Demo Data Listeners
    function loadSafeDemo() {
        numProcessesInput.value = 5;
        numResourcesInput.value = 3;
        
        const alloc = [
            [0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]
        ];
        const max = [
            [7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]
        ];
        const avail = [3, 3, 2];
        
        initializeTables(alloc, max, avail);
    }

    function loadDeadlockDemo() {
        numProcessesInput.value = 3;
        numResourcesInput.value = 3;
        
        const alloc = [
            [2, 0, 0], [2, 1, 1], [2, 1, 1]
        ];
        const max = [
            [3, 2, 2], [6, 1, 3], [3, 1, 4]
        ];
        const avail = [1, 1, 1];
        
        initializeTables(alloc, max, avail);
    }

    // Algorithmic Core
    function calculateBankersAlgorithm() {
        const numProcesses = parseInt(numProcessesInput.value);
        const numResources = parseInt(numResourcesInput.value);

        const allocation = [];
        const max = [];
        const available = [];
        const need = [];

        // Read and Validate Matrices
        for (let i = 0; i < numProcesses; i++) {
            allocation[i] = [];
            max[i] = [];
            need[i] = [];
            for (let j = 0; j < numResources; j++) {
                const allocVal = parseInt(document.getElementById(`alloc-${i}-${j}`).value) || 0;
                const maxVal = parseInt(document.getElementById(`max-${i}-${j}`).value) || 0;
                
                allocation[i][j] = allocVal;
                max[i][j] = maxVal;
                need[i][j] = maxVal - allocVal;

                if (need[i][j] < 0) {
                    showToast(`Data Error: Process P${i} requests more Resource ${String.fromCharCode(65+j)} than its Maximum Claim.`);
                    return;
                }
            }
        }

        // Read Available array
        for (let j = 0; j < numResources; j++) {
            available[j] = parseInt(document.getElementById(`avail-${j}`).value) || 0;
        }

        // Display Need Matrix
        displayNeedMatrix(need, numProcesses, numResources);
        resultsSection.style.opacity = '0';
        resultsSection.classList.remove('hidden');

        // Execute Algorithm
        const safeSequence = [];
        const finish = new Array(numProcesses).fill(false);
        const work = [...available];  // Deep copy of available
        let count = 0;
        
        executionLog.innerHTML = '';
        stepByStep.classList.remove('hidden');
        safeSequenceContainer.classList.add('hidden');

        let logDelays = 0;
        const addLog = (html, className = 'log-info') => {
            const li = document.createElement('li');
            li.className = className;
            li.innerHTML = html;
            li.style.animationDelay = `${logDelays * 0.1}s`;
            executionLog.appendChild(li);
            logDelays++;
        };

        addLog(`<strong>[Initialization]</strong> Original Available Vector: [${work.join(', ')}]`, 'log-info');

        let loopLimit = 0;
        let isDeadlock = false;

        while (count < numProcesses) {
            let found = false;
            for (let p = 0; p < numProcesses; p++) {
                if (!finish[p]) {
                    let canAllocate = true;
                    for (let j = 0; j < numResources; j++) {
                        if (need[p][j] > work[j]) {
                            canAllocate = false;
                            break;
                        }
                    }

                    if (canAllocate) {
                        for (let j = 0; j < numResources; j++) {
                            work[j] += allocation[p][j];
                        }
                        safeSequence.push(p);
                        finish[p] = true;
                        found = true;
                        count++;
                        addLog(`<strong>[Execution P${p}]</strong> Need [${need[p].join(', ')}] ≤ Work [${work.map((v, i) => v - allocation[p][i]).join(', ')}]. Allocated, Process Finished, Resources Freed. New Work Vector: [${work.join(', ')}]`, 'log-success');
                    }
                }
            }

            if (!found) {
                isDeadlock = true;
                break;
            }
        }

        // Final Resolution
        setTimeout(() => {
            if (isDeadlock) {
                const icon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
                statusDisplay.innerHTML = `${icon} Deadlock Detected! Unsafe State.`;
                statusDisplay.className = 'status-indicator status-deadlock';
                
                let deadlockedProcesses = [];
                for (let i = 0; i < numProcesses; i++) {
                    if (!finish[i]) deadlockedProcesses.push(`P${i}`);
                }
                addLog(`<strong>[Failure]</strong> System lacks resources to satisfy remaining processes: ${deadlockedProcesses.join(', ')}. Deadlock occurs.`, 'log-danger');
            } else {
                const icon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
                statusDisplay.innerHTML = `${icon} System in Safe State. Deadlock Prevented.`;
                statusDisplay.className = 'status-indicator status-safe';
                
                safeSequenceContainer.classList.remove('hidden');
                displaySafeSequence(safeSequence);
                addLog(`<strong>[Success]</strong> All processes executed successfully.`, 'log-success');
            }
            
            // Fade in results
            resultsSection.style.transition = 'opacity 0.6s ease';
            resultsSection.style.opacity = '1';
            resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    }

    function displayNeedMatrix(need, p, r) {
        let html = '<table class="matrix-table"><thead><tr><th>Process</th>';
        for (let j = 0; j < r; j++) {
            html += `<th>${String.fromCharCode(65 + j)}</th>`;
        }
        html += '</tr></thead><tbody>';

        for (let i = 0; i < p; i++) {
            html += `<tr><td><span class="process-label">P${i}</span></td>`;
            for (let j = 0; j < r; j++) {
                html += `<td><div class="need-cell">${need[i][j]}</div></td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
        needMatrixDisplay.innerHTML = html;
    }

    function displaySafeSequence(sequence) {
        let html = '';
        sequence.forEach((p, index) => {
            html += `<span class="process-badge" style="animation-delay: ${index * 0.15}s">P${p}</span>`;
            if (index < sequence.length - 1) {
                html += `<span class="sequence-arrow" style="animation-delay: ${index * 0.15 + 0.08}s">→</span>`;
            }
        });
        safeSequenceDisplay.innerHTML = html;
    }
});
