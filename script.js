
function setAppTheme(themeMode) {
    const body = document.body;
    const thumb = document.getElementById('theme-slider-thumb');
    const nodes = document.querySelectorAll('.theme-slider-node');
    
    // Fallback indicator checking to support your legacy components safely
    const legacyIcon = document.getElementById('theme-icon');

    // 1. Synchronize Slider Track Positioning (if slider nodes exist in the active view)
    if (nodes.length === 3 && thumb) {
        nodes.forEach(node => node.classList.remove('active'));
        
        if (themeMode === 'light') {
            thumb.style.left = "2px";
            nodes[0].classList.add('active');
        } else if (themeMode === 'system') {
            thumb.style.left = "45px";
            nodes[1].classList.add('active');
        } else if (themeMode === 'dark') {
            thumb.style.left = "88px";
            nodes[2].classList.add('active');
        }
    }

    // 2. Evaluate Active Dark State Condition
    let isDark = false;
    if (themeMode === 'system') {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    } else {
        isDark = (themeMode === 'dark');
    }

    // 3. Apply Target CSS Classes & Attributes to DOM
    if (isDark) {
        body.classList.add('dark-mode');
        document.documentElement.setAttribute('data-theme', 'dark');
        if (legacyIcon) legacyIcon.innerText = '☀️';
    } else {
        body.classList.remove('dark-mode');
        document.documentElement.setAttribute('data-theme', 'light');
        if (legacyIcon) legacyIcon.innerText = '🌙';
    }

    // 4. Save Selection State to Legacy LocalStorage Key
    localStorage.setItem('user-theme', themeMode);

    // 5. Dynamic Update Rule for JSXGraph Boards
    if (typeof board !== 'undefined' && board !== null) {
        board.containerObj.style.backgroundColor = isDark ? '#1e293b' : '#ffffff';
    }
}

/**
 * Legacy bridge fallback to prevent breaking structural anchors
 */
function toggleTheme() {
    const isCurrentlyDark = document.body.classList.contains('dark-mode');
    setAppTheme(isCurrentlyDark ? 'light' : 'dark');
}

// 6. Automated Initialize hook on DOM Load
window.addEventListener('DOMContentLoaded', () => {
    // Falls back to light mode if running for the first time
    const savedTheme = localStorage.getItem('user-theme') || 'light';
    setAppTheme(savedTheme);
});

// =========================================================================
// 1. GLOBAL STATE & LOADING
// =========================================================================
let data = {}; // This will hold your JSON content
let currentStack = [];
let currentIndex = 0;
let board = null;
let currentTaskIndex = 0;

// 📦 Initialize or grab saved bookmarks from browser cache memory
let bookmarkedCards = JSON.parse(localStorage.getItem('math_bookmarks')) || [];

// 🔄 Updates the visual state of the star button based on current card save status
function updateBookmarkUI() {
    if (!currentStack || currentStack.length === 0) return;
    
    const currentCard = currentStack[currentIndex];
    const starSvg = document.getElementById('bookmark-star-svg');
    
    if (!starSvg) return;
    
    const isSaved = bookmarkedCards.some(card => card.q === currentCard.q);
    
    if (isSaved) {
        starSvg.setAttribute('fill', '#f59e0b');   // Gold fill
        starSvg.style.stroke = '#f59e0b';          // Gold outline
    } else {
        starSvg.setAttribute('fill', 'none');       // Empty fill
        starSvg.style.stroke = '#2c3e50';          // Return to default dark outline
    }
}

// ⭐️ Toggles adding/removing cards when the user clicks the bookmark button chip
function toggleCurrentBookmark(event) {
    if (event) event.stopPropagation(); // Stops card from flipping over accidentally
    if (!currentStack || currentStack.length === 0) return;
    
    const currentCard = currentStack[currentIndex];
    const cardIndex = bookmarkedCards.findIndex(card => card.q === currentCard.q);
    
    if (cardIndex > -1) {
        // Already exists? Remove it!
        bookmarkedCards.splice(cardIndex, 1);
    } else {
        // New card? Clone it cleanly alongside its structural properties
        const savedItem = {
            q: currentCard.q,
            a: currentCard.a,
            help: currentCard.help || "",
            tasks: currentCard.tasks || null,
            jxg: currentCard.jxg || null
        };
        bookmarkedCards.push(savedItem);
    }
    
    // Save updated array list straight back into localStorage memory cache
    localStorage.setItem('math_bookmarks', JSON.stringify(bookmarkedCards));
    updateBookmarkUI();
}


/**
 * Loads the JSON file and initializes the menu
 */
async function loadData() {
    try {
        // Change 'data.json' to the correct path if it's in a subfolder
        const response = await fetch('data.json'); 
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        data = await response.json();
        console.log("Data loaded successfully:", data);
        
        // ---------------------------------------------------------
        // 📊 STATS COUNTER LOGIC (ADDED HERE)
        // ---------------------------------------------------------
        let totalFlashcards = 0;
        let totalMCQs = 0;

        // Loop through every category key inside your loaded data object
        for (let category in data) {
            data[category].forEach(card => {
                // Count the parent card as a flashcard
                totalFlashcards++;

                // If sub-tasks exist, look inside them
                if (card.tasks && card.tasks.length > 0) {
                    card.tasks.forEach(task => {
                        if (task.options && task.options.length > 0) {
                            totalMCQs++; // It has options, it's an MCQ
                        } else {
                            totalFlashcards++; // No options, it's a flashcard task
                        }
                    });
                }
            });
        }

        let grandTotal = totalFlashcards + totalMCQs;

        // Display the calculated stats in your HTML placeholder element
        const statEl = document.getElementById('stat-counter');
        if (statEl) {
            statEl.innerHTML = `სულ: ${grandTotal} | 🗂️ ბარათი: ${totalFlashcards} | 📝 ამოცანა: ${totalMCQs}`;
        }
        // ---------------------------------------------------------
        
        // Build the menu buttons based on the JSON keys
        createCategoryMenu();
        
    } catch (error) {
        console.error("Failed to load math data:", error);
        const menuEl = document.getElementById('menu');
        if (menuEl) {
            menuEl.innerHTML = `<p style="color:red; padding:20px;">შეცდომა მონაცემების ჩატვირთვისას. <br> გთხოვთ შეამოწმოთ data.json ფაილი.</p>`;
        }
    }
}

/**
 * Dynamically creates buttons for each category found in the JSON
 */
function createCategoryMenu() {
    const menuContainer = document.getElementById('menu');
    if (!menuContainer) return;

    menuContainer.innerHTML = ""; // Clear existing content
    
    Object.keys(data).forEach(categoryName => {
        const btn = document.createElement('button');
        
        // Add your original class plus a new one for specific styling
        btn.classList.add('category-btn', 'menu-card'); 
        
        // Since the emoji is already in the categoryName string, 
        // we just put the whole string inside the button.
        btn.innerHTML = `
            <div class="card-content">${categoryName}</div>
        `;

        btn.onclick = () => startStack(categoryName);
        menuContainer.appendChild(btn);
    });
}

// 2. CORE UTILITIES
function shuffleArray(array) {
    if (!array) return;
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// 3. NAVIGATION FUNCTIONS
function startStack(name) {
    if (!data || !data[name]) return;
    
    // Support both direct arrays and {cards: []} structures
    const categorySource = Array.isArray(data[name]) ? data[name] : data[name].cards;
    
    currentStack = [...categorySource];
    shuffleArray(currentStack);
    currentIndex = 0;
    
    const titleEl = document.getElementById('category-title');
    if (titleEl) titleEl.innerText = name;
    
    document.getElementById('menu').style.display = 'none';
    document.getElementById('player').style.display = 'block';
    updateCard();
}

function updateCard() {
    if (currentStack.length === 0) return;

    const card = currentStack[currentIndex];
    const textEl = document.getElementById('q-text-content');
    const aEl = document.getElementById('a-text');
    const imgEl = document.getElementById('q-img'); 
    const graphEl = document.getElementById('jxgbox');
    const flashcard = document.querySelector('.flashcard');
    const helpBtn = document.getElementById('help-btn');
    const taskBtn = document.getElementById('task-btn');
  
    closeTask();
    closeTheory();
    updateBookmarkUI();
    
    // 1. IMMEDIATELY reset the flip state so the animation starts
    if (flashcard) {
        flashcard.classList.remove('flipped');
        flashcard.onclick = toggleFlip; 
        
        // 📱 Setup Touch Swipe Gestures for Mobile & Tablets Safely
        setupSwipeGestures(flashcard);
    }

    // 2. DELAY the content update slightly (e.g., 50-100ms) 
    // This prevents the "spoiler" flash of the next answer.
    setTimeout(() => {
        if (textEl) textEl.innerHTML = card.q || "";
        if (aEl) {
            aEl.innerHTML = `<div class="back-content">${card.a || ""}</div>`;
        }

        // Image handling
        if (imgEl) {
            if (card.img) {
                imgEl.src = card.img;
                imgEl.style.display = "block";
            } else {
                imgEl.style.display = "none";
            }
        }

        // Theory/Help button visibility
        if (helpBtn) {
            if (card.help && card.help.trim() !== "") {
                helpBtn.style.display = "inline-block";
                helpBtn.onclick = openTheory;
            } else {
                helpBtn.style.display = "none";
            }
        }

        // Task button visibility
        if (taskBtn) {
            if (card.tasks && Array.isArray(card.tasks) && card.tasks.length > 0) {
                taskBtn.style.display = "inline-block";
                taskBtn.onclick = openTask; 
            } else {
                taskBtn.style.display = "none";
            }
        }

        // JSXGraph handling
        if (graphEl) {
            if (board) {
                JXG.JSXGraph.freeBoard(board);
                board = null; 
            }
            if (card.func && card.func.trim() !== "") {
                graphEl.style.display = "block";
                graphEl.style.visibility = "visible"; 
                graphEl.style.pointerEvents = "none"; 
                // Nested timeout for graph rendering to ensure the DOM is ready
                setTimeout(() => { renderGraph(card.func); }, 50);
            } else {
                graphEl.style.display = "none";
            }
        }

        // Render KaTeX math AFTER the content has been updated
        if (typeof window.renderMathInElement === 'function') {
            renderMathInElement(document.getElementById('player'), {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false}
                ],
                throwOnError: false
            });
        }
    }, 100); // 100ms is usually the "sweet spot" for flip animations

    // Progress text (can stay outside the timeout as it's not on the card face)
    const progressEl = document.getElementById('progress');
    if (progressEl) progressEl.innerText = `${currentIndex + 1} / ${currentStack.length}`;
}

// 4. THEORY MODAL FUNCTIONS
function openTheory(event) {
    if (event) event.stopPropagation();
    const card = currentStack[currentIndex];
    const modal = document.getElementById('theory-modal');
    const helpTextModal = document.getElementById('help-text-modal');

    if (modal && helpTextModal && card.help) {
        helpTextModal.innerHTML = card.help;
        modal.style.display = "block";
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(helpTextModal, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false}
                ]
            });
        }
    }
}

function closeTheory() {
    const modal = document.getElementById('theory-modal');
    if (modal) modal.style.display = "none";
}

// 5. CORE GRAPHING & FLIPPING
function renderGraph(functionString) {
    if (typeof JXG === 'undefined') return;
    if (board) { JXG.JSXGraph.freeBoard(board); board = null; }
    try {
        board = JXG.JSXGraph.initBoard('jxgbox', {
            boundingbox: [-10, 10, 10, -10],
            axis: true,
            showCopyright: false,
            showNavigation: false,
            keepaspectratio: true
        });
        board.create('functiongraph', [function(x) {
            // Evaluates the string from the JSON
            try { return eval(functionString); } catch(e) { return 0; }
        }], { strokeWidth: 3, strokeColor: '#4a90e2' });
    } catch (err) {
        console.error("Board Initialization Failed:", err);
    }
}

function nextCard() {
    currentIndex = (currentIndex + 1) % currentStack.length;
    updateCard();
}

function prevCard() {
    currentIndex = (currentIndex - 1 + currentStack.length) % currentStack.length;
    updateCard();
}

function goHome() {
    // Hide search button when going to main menu
    const searchBackBtn = document.getElementById('back-to-search-btn');
    if (searchBackBtn) searchBackBtn.style.display = 'none';
    
    // Clear search input
    document.getElementById('app-search').value = "";
    
    document.getElementById('menu').style.display = 'grid';
    document.getElementById('menu').classList.remove('searching');
    document.getElementById('player').style.display = 'none';
    createCategoryMenu();
}

function toggleFlip() {
    const flashcard = document.querySelector('.flashcard');
    const graphEl = document.getElementById('jxgbox');
    if (!flashcard) return;
    flashcard.classList.toggle('flipped');
    
    // Hide graph on back of card to prevent overlap
    if (graphEl) {
        if (flashcard.classList.contains('flipped')) {
            graphEl.style.visibility = "hidden";
        } else {
            if (currentStack[currentIndex] && currentStack[currentIndex].func) {
                graphEl.style.visibility = "visible";
            }
        }
    }
}

// 6. TASK MODAL LOGIC
function openTask(event) {
    if (event) event.stopPropagation();
    const card = currentStack[currentIndex];
    if (!card.tasks || card.tasks.length === 0) return;
    currentTaskIndex = 0; 
    displayTask();
    document.getElementById('task-modal').style.display = "block";
}

function displayTask() {
    const card = currentStack[currentIndex];
    const task = card.tasks[currentTaskIndex];
    
    const taskTextContainer = document.getElementById('task-text-modal');
    const answerBtn = document.getElementById('show-task-answer-btn');
    const answerText = document.getElementById('task-answer-text');
    const answerWrapper = document.getElementById('task-answer-wrapper');
    const navControls = document.getElementById('task-nav-controls');
    const mainContent = document.getElementById('task-main-content'); 
    const hBtn = document.getElementById('hint-btn');
    const hText = document.getElementById('task-hint-text');
    
    if (hText) hText.style.display = "none";

    if (task.hint && task.hint.trim() !== "") {
        hBtn.style.display = "inline-block";
        hText.innerHTML = task.hint; 
    } else {
        hBtn.style.display = "none";
    }

    // Clean up any dynamically generated elements from previous runs
    const oldGame = document.getElementById('active-matching-game');
    if (oldGame) oldGame.remove();
    
    const oldOptions = document.getElementById('active-quiz-options');
    if (oldOptions) oldOptions.remove();

    taskTextContainer.style.display = "block";
    
    // --- BRANCHING LOGIC FOR TASK TYPES ---
    if (task.type === "matching" && task.matchingData) {
        taskTextContainer.style.display = "none";
        if (answerWrapper) answerWrapper.style.display = "none";
        
        const gameWrapper = document.createElement('div');
        gameWrapper.id = "active-matching-game";
        gameWrapper.className = "matching-wrapper";
        
        const isGraphMatch = task.matchingData[0].bbox !== undefined;
        const instructions = isGraphMatch ? "შეუსაბამეთ გრაფიკები განტოლებებს:" : "შეუსაბამეთ შესაბამისი მნიშვნელობები:";

        gameWrapper.innerHTML = `
            <div style="width: 100%; text-align: center; margin-bottom: 20px;">
                <p style="font-weight: bold; color: var(--text-primary); font-size: 1.1em; margin: 0;">
                    ${instructions}
                </p>
            </div>
            <div style="display: flex; justify-content: space-around; align-items: flex-start; gap: 20px;">
                <div class="match-col" style="flex: 1;"><div id="card-draggables"></div></div>
                <div class="match-col" style="flex: 1;"><div id="card-targets"></div></div>
            </div>
        `;
        
        if (mainContent) {
            mainContent.appendChild(gameWrapper);
        } else {
            taskTextContainer.parentElement.appendChild(gameWrapper);
        }

        if (isGraphMatch) {
            renderMatchingGameLogic(task.matchingData);
        } else {
            renderTextMatchingLogic(task.matchingData);
        }

    } else if (task.options && Array.isArray(task.options) && task.options.length > 0) {
        // --- MULTIPLE CHOICE TASK TYPE ---
        taskTextContainer.innerHTML = task.q || "";
        
        // Hide standard answer button and text wrapper (the buttons will handle showing the result)
        if (answerWrapper) answerWrapper.style.display = "none";
        
        // Create a wrapper for our MCQ buttons
        const optionsWrapper = document.createElement('div');
        optionsWrapper.id = "active-quiz-options";
        optionsWrapper.className = "quiz-options-container"; // Reference your CSS styles
        optionsWrapper.style.cssText = "display: flex; flex-direction: column; gap: 12px; margin: 20px 0; width: 100%;";

        // Generate choices dynamically
        task.options.forEach((optionText, index) => {
            const btn = document.createElement('button');
            btn.className = "option-btn"; // Reference your MCQ button CSS
            btn.innerHTML = optionText;
            btn.onclick = () => handleOptionSelection(btn, index, task.correct, task.options);
            optionsWrapper.appendChild(btn);
        });

        // Insert buttons inside the modal main content area
        if (mainContent) {
            mainContent.appendChild(optionsWrapper);
        } else {
            taskTextContainer.parentElement.appendChild(optionsWrapper);
        }

    } else {
        // --- STANDARD TASK TYPE (Traditional Fallback) ---
        if (answerWrapper) answerWrapper.style.display = "block";
        answerBtn.style.display = "inline-block";
        answerText.style.display = "none";
        answerBtn.innerText = "პასუხის ნახვა";
        
        taskTextContainer.innerHTML = task.q || "";
        answerText.innerHTML = "პასუხი: " + (task.a || "");
    }

    const taskNumEl = document.getElementById('task-number');
    if (taskNumEl) taskNumEl.innerText = `${currentTaskIndex + 1} / ${card.tasks.length}`;
    if (navControls) navControls.style.visibility = (card.tasks.length > 1) ? "visible" : "hidden";

    if (typeof renderMathInElement === 'function') {
        renderMathInElement(document.getElementById('task-modal'), {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '$', right: '$', display: false},
                {left: '\\(', right: '\\)', display: false}
            ]
        });
    }
}
function handleOptionSelection(clickedButton, selectedIndex, correctIndex, optionsArray) {
    const parentContainer = document.getElementById('active-quiz-options');
    const buttons = parentContainer.querySelectorAll('.option-btn');
    
    // Disable all options so they can't change their mind
    buttons.forEach((button, index) => {
        button.disabled = true;
        
        if (index === correctIndex) {
            button.classList.add('correct'); // Highlights the correct choice in green
        } else if (index === selectedIndex) {
            button.classList.add('wrong'); // Highlights their wrong choice in red
        }
    });

    // Dynamically inject/reveal the final response below the options
    let feedbackDiv = document.getElementById('mcq-feedback-banner');
    if (!feedbackDiv) {
        feedbackDiv = document.createElement('div');
        feedbackDiv.id = 'mcq-feedback-banner';
        feedbackDiv.style.cssText = "margin-top: 15px; padding: 12px; border-radius: 8px; font-weight: bold; font-size: 1.05em; text-align: center;";
        parentContainer.appendChild(feedbackDiv);
    }

    if (selectedIndex === correctIndex) {
        feedbackDiv.style.backgroundColor = "rgba(16, 185, 129, 0.1)";
        feedbackDiv.style.color = "#065f46";
        feedbackDiv.innerHTML = `🎉 სწორია! პასუხია: ${optionsArray[correctIndex]}`;
    } else {
        feedbackDiv.style.backgroundColor = "rgba(239, 68, 68, 0.1)";
        feedbackDiv.style.color = "#991b1b";
        feedbackDiv.innerHTML = `❌ არასწორია. სწორი პასუხია: ${optionsArray[correctIndex]}`;
    }

    // Parse the math inside the feedback banner instantly
    if (typeof renderMathInElement === 'function') {
        renderMathInElement(feedbackDiv, {
            delimiters: [
                {left: '$', right: '$', display: false},
                {left: '\\(', right: '\\)', display: false}
            ]
        });
    }
}

function renderTextMatchingLogic(data) {
    const draggablesContainer = document.getElementById('card-draggables');
    const targetsContainer = document.getElementById('card-targets');
    
    // Clear them out first to be safe
    draggablesContainer.innerHTML = "";
    targetsContainer.innerHTML = "";

    // Shuffle the right column so it's a real game
    const shuffledTargets = [...data].sort(() => Math.random() - 0.5);

    // Create Left Column (Degrees)
    data.forEach(item => {
        const d = document.createElement('div');
        d.className = "match-btn clickable-item"; // Add a class that has 'cursor: pointer'
        d.innerHTML = item.eq; 
        d.dataset.id = item.id;
        
        // This is the missing piece! The click event:
        d.onclick = () => handleMatchSelection(d, 'left'); 
        
        draggablesContainer.appendChild(d);
    });

    // Create Right Column (Radians)
    shuffledTargets.forEach(item => {
        const t = document.createElement('div');
        t.className = "match-btn clickable-item";
        t.innerHTML = item.func; 
        t.dataset.id = item.id;
        
        // And for the right side:
        t.onclick = () => handleMatchSelection(t, 'right');
        
        targetsContainer.appendChild(t);
    });
    const gameArea = document.getElementById('active-matching-game');
    if (typeof renderMathInElement === 'function' && gameArea) {
        renderMathInElement(gameArea);
    }
}
// Helper to handle the actual Drag/Drop and JSXGraph
function renderMatchingGameLogic(matchingData) {
    const dragCont = document.getElementById('card-draggables');
    const targetCont = document.getElementById('card-targets');

    // 1. Create Draggables
    [...matchingData].sort(() => Math.random() - 0.5).forEach(item => {
        const div = document.createElement('div');
        div.className = 'drag-item small';
        div.draggable = true;
        div.id = `drag-${item.id}`;
        div.innerHTML = `\\(${item.eq}\\)`;
        div.addEventListener('dragstart', (e) => e.dataTransfer.setData("text", e.target.id));
        dragCont.appendChild(div);
    });

    // 2. Create Targets
    matchingData.forEach(item => {
        const zone = document.createElement('div');
        zone.className = 'drop-zone card-zone';
        zone.id = `target-${item.id}`;
        zone.innerHTML = `<div id="board-${item.id}" class="mini-graph-card"></div><div class="snap-slot">ჩააგდეთ აქ</div>`;
        
        zone.addEventListener('dragover', (e) => e.preventDefault());
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            const draggedId = e.dataTransfer.getData("text");
            if (draggedId.split('-')[1] === item.id) {
                const draggedEl = document.getElementById(draggedId);
                zone.querySelector('.snap-slot').innerHTML = draggedEl.innerHTML;
                zone.classList.add('correct-match');
                draggedEl.style.visibility = 'hidden';
            }
        });
        targetCont.appendChild(zone);

        // 3. Initialize Graph
        setTimeout(() => {
            const board = JXG.JSXGraph.initBoard(`board-${item.id}`, {
                boundingbox: item.bbox || [-5, 5, 5, -5], 
                axis: true, showCopyright: false, showNavigation: false
            });
            board.create('functiongraph', [new Function('x', `return ${item.func}`)], {strokeWidth: 2});
        }, 100);
    });
    const gameArea = document.getElementById('active-matching-game');
    if (typeof renderMathInElement === 'function' && gameArea) {
        renderMathInElement(gameArea);
    }
}


let selectedLeft = null;
let selectedRight = null;

function handleMatchSelection(element, side) {
    // 1. Handle selection highlighting
    if (side === 'left') {
        if (selectedLeft) selectedLeft.classList.remove('selected');
        selectedLeft = (selectedLeft === element) ? null : element;
    } else {
        if (selectedRight) selectedRight.classList.remove('selected');
        selectedRight = (selectedRight === element) ? null : element;
    }
    
    if (element === selectedLeft || element === selectedRight) {
        element.classList.add('selected');
    }

    // 2. Check for match
    if (selectedLeft && selectedRight) {
        if (selectedLeft.dataset.id === selectedRight.dataset.id) {
            // SUCCESS
            selectedLeft.classList.add('matched-correct');
            selectedRight.classList.add('matched-correct');
            selectedLeft.onclick = null; // Disable clicks on found pairs
            selectedRight.onclick = null;
            selectedLeft = null;
            selectedRight = null;
        } else {
            // ERROR
            const l = selectedLeft;
            const r = selectedRight;
            l.classList.add('matched-wrong');
            r.classList.add('matched-wrong');
            
            setTimeout(() => {
                l.classList.remove('selected', 'matched-wrong');
                r.classList.remove('selected', 'matched-wrong');
            }, 500);
            
            selectedLeft = null;
            selectedRight = null;
        }
    }
}

function toggleTaskAnswer() {
    const ansText = document.getElementById('task-answer-text');
    const btn = document.getElementById('show-task-answer-btn');
    if (!ansText || !btn) return;

    if (ansText.style.display === "none" || ansText.style.display === "") {
        ansText.style.display = "block";
        btn.innerText = "პასუხის დამალვა";
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(ansText, { delimiters: [{left: '$', right: '$', display: false}] });
        }
    } else {
        ansText.style.display = "none";
        btn.innerText = "პასუხის ნახვა";
    }
}

function toggleHint() {
    const hintText = document.getElementById('task-hint-text');
    if (!hintText) return;

    if (hintText.style.display === "none") {
        hintText.style.display = "block";
        
        // This is vital: Render the math equations inside the hint
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(hintText, {
                delimiters: [
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false}
                ],
                throwOnError: false
            });
        }
    } else {
        hintText.style.display = "none";
    }
}

function changeTask(direction) {
    const card = currentStack[currentIndex];
    currentTaskIndex = (currentTaskIndex + direction + card.tasks.length) % card.tasks.length;
    displayTask();
}

function closeTask() {
    const modal = document.getElementById('task-modal');
    if (modal) modal.style.display = "none";
}

// Modal closing behavior
window.onclick = function(event) {
    const tModal = document.getElementById('theory-modal');
    const taskModal = document.getElementById('task-modal');
    if (event.target == tModal) closeTheory();
    if (event.target == taskModal) closeTask();
};

// =========================================================================
// GLOBAL STATE VARIABLES (Add to top of script.js)
// =========================================================================
let testQuestions = [];
let currentTestIndex = 0;
let testScore = 0;
let testTimerInterval = null;
let testTimeRemaining = 0; 
let totalTestTime = 0;

// =========================================================================
// RE-CONFIGURED CORE FUNCTIONS (Replace existing ones)
// =========================================================================

/**
 * Builds the visual menu options inside your existing .menu-container
 */
function createCategoryMenu() {
    const menuContainer = document.getElementById('menu');
    if (!menuContainer) return;

    // Clears the menu container dynamically
    menuContainer.innerHTML = ""; 

    // Create cards for each main math branch
    Object.keys(data).forEach(categoryName => {
        const btn = document.createElement('button');
        btn.className = 'category-btn menu-card'; 
        
        btn.innerHTML = `
            <span class="card-content" style="display: block;">${categoryName}</span>
        `;

        btn.onclick = () => startStack(categoryName);
        menuContainer.appendChild(btn);
    });
}

/**
 * Returns UI back to the main dashboard state safely
 */
function goHome() {
    const searchBackBtn = document.getElementById('back-to-search-btn');
    if (searchBackBtn) searchBackBtn.style.display = 'none';
    
    const searchInput = document.getElementById('app-search');
    if (searchInput) searchInput.value = "";
    
    // Hide test elements and card players
    document.getElementById('test-player').style.display = 'none';
    document.getElementById('test-results').style.display = 'none';
    document.getElementById('player').style.display = 'none';

    // Show top navigation controls and the menu grid
    document.querySelector('.top-nav-bar').style.display = 'flex';
    const menuContainer = document.getElementById('menu');
    menuContainer.style.display = 'grid'; 
    menuContainer.classList.remove('searching');
    
    createCategoryMenu();
}

// =========================================================================
// MIXED TEST ENGINE (Paste at the bottom of script.js)
// =========================================================================
// =========================================================================
// MIXED TEST ENGINE & SIDEBAR ROUTING
// =========================================================================

/**
 * Gathers all matching MCQs across all categories and starts a random test
 * @param {number} numQuestions - Total number of questions to pull
 */
function startRandomTest(numQuestions = 10) {
    testQuestions = [];
    
    // 1. Gather all tasks that have structural multiple-choice options
    Object.keys(data).forEach(categoryName => {
        const categorySource = Array.isArray(data[categoryName]) ? data[categoryName] : data[categoryName].cards;
        
        categorySource.forEach(card => {
            if (card.tasks && Array.isArray(card.tasks)) {
                card.tasks.forEach(task => {
                    if (task.options && Array.isArray(task.options) && task.options.length > 0) {
                        testQuestions.push(task);
                    }
                });
            }
        });
    });

    // 2. Error handling if no multiple-choice items exist
    if (testQuestions.length === 0) {
        showAppAlert("ტესტები ვერ მოიძებნა! დარწმუნდით, რომ ფაილში გაქვთ 'options' ველის მქონე კითხვები.");
        return;
    }

    // 3. Shuffle arrays cleanly using existing helper or fallback random sort
    if (typeof shuffleArray === 'function') {
        shuffleArray(testQuestions);
    } else {
        testQuestions.sort(() => Math.random() - 0.5);
    }
    
    // Slice down to requested constraint length
    testQuestions = testQuestions.slice(0, Math.min(numQuestions, testQuestions.length));

    // 4. Reset engine states & compute structural timers (90s per question)
    currentTestIndex = 0;
    testScore = 0;
    testTimeRemaining = testQuestions.length * 90; 
    totalTestTime = testTimeRemaining;

    // 5. De-render standard view panels and activate test viewport
    document.getElementById('menu').style.display = 'none';
    if (document.querySelector('.top-nav-bar')) {
        document.querySelector('.top-nav-bar').style.display = 'none';
    }
    document.getElementById('player').style.display = 'none';
    document.getElementById('test-results').style.display = 'none';
    document.getElementById('test-player').style.display = 'block';

    startTestTimer();
    displayTestQuestion();
}

/**
 * Renders the active test question state to the DOM and builds choice options
 */
function displayTestQuestion() {
    const task = testQuestions[currentTestIndex];
    
    document.getElementById('test-next-btn').style.display = "none";
    const optionsContainer = document.getElementById('test-options');
    optionsContainer.innerHTML = "";
    
    document.getElementById('test-question-text').innerHTML = task.q;
    document.getElementById('test-progress-text').innerText = `კითხვა: ${currentTestIndex + 1} / ${testQuestions.length}`;
    
    const progressPercent = (currentTestIndex / testQuestions.length) * 100;
    document.getElementById('test-progress-bar').style.width = `${progressPercent}%`;

    // Generate option elements dynamically
    task.options.forEach((optionText, index) => {
        const btn = document.createElement('button');
        btn.className = "option-btn";
        btn.style.cssText = "width: 100%; text-align: left; margin-bottom: 8px;";
        btn.innerHTML = optionText;
        
        btn.onclick = () => submitTestAnswer(btn, index, task.correct);
        optionsContainer.appendChild(btn);
    });

    // Fire LaTeX compiling post-render
    if (typeof renderMathInElement === 'function') {
        renderMathInElement(document.getElementById('test-player'), {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '$', right: '$', display: false},
                {left: '\\(', right: '\\)', display: false}
            ],
            throwOnError: false
        });
    }
}

/**
 * Handles processing choice submission, tracking scoring accuracy, and styling nodes
 */
function submitTestAnswer(clickedBtn, selectedIndex, correctIndex) {
    const optionsContainer = document.getElementById('test-options');
    const buttons = optionsContainer.querySelectorAll('.option-btn');

    buttons.forEach((btn, index) => {
        btn.disabled = true;
        if (index === correctIndex) {
            btn.classList.add('correct');
        } else if (index === selectedIndex) {
            btn.classList.add('wrong');
        }
    });

    if (selectedIndex === correctIndex) {
        testScore++;
    }

    document.getElementById('test-next-btn').style.display = "block";
}

/**
 * Navigates to the next test item or cleanly calls evaluation completion sequences
 */
function nextTestQuestion() {
    currentTestIndex++;
    if (currentTestIndex < testQuestions.length) {
        displayTestQuestion();
    } else {
        finishTest();
    }
}

/**
 * Runs execution loops for the countdown manager engine
 */
function startTestTimer() {
    if (testTimerInterval) clearInterval(testTimerInterval);
    updateTimerDisplay();
    
    testTimerInterval = setInterval(() => {
        testTimeRemaining--;
        updateTimerDisplay();
        
        if (testTimeRemaining <= 0) {
            clearInterval(testTimerInterval);
            showAppAlert("დრო ამოიწურა!");
            finishTest();
        }
    }, 1000);
}

/**
 * Syncs the internal time remaining integer state safely to visual layouts
 */
function updateTimerDisplay() {
    const minutes = Math.floor(testTimeRemaining / 60);
    const seconds = testTimeRemaining % 60;
    const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    document.getElementById('test-timer').innerText = `⏱️ ${formattedTime}`;
}

/**
 * Halts timers, compiles performance metrics, and serves final results screen
 */
function finishTest() {
    clearInterval(testTimerInterval);
    document.getElementById('test-progress-bar').style.width = "100%";

    const timeSpentSeconds = totalTestTime - testTimeRemaining;
    const spentMinutes = Math.floor(timeSpentSeconds / 60);
    const spentSeconds = timeSpentSeconds % 60;
    const formattedSpentTime = `${String(spentMinutes).padStart(2, '0')}:${String(spentSeconds).padStart(2, '0')}`;

    document.getElementById('results-score').innerText = `სწორი პასუხები: ${testScore} / ${testQuestions.length}`;
    document.getElementById('results-time').innerText = `გახარჯული დრო: ${formattedSpentTime}`;

    document.getElementById('test-player').style.display = 'none';
    document.getElementById('test-results').style.display = 'block';
}

/**
 * Safeguards users against accidental state destruction mid-test
 */
function exitTest() {
    if (confirm("ნამდვილად გსურთ ტესტირების შეწყვეტა? მიმდინარე პროგრესი დაიკარგება.")) {
        clearInterval(testTimerInterval);
        goHomeFromTest();
    }
}

/**
 * Disconnects operational view state frames of active testing to fallback home templates
 */
function goHomeFromTest() {
    document.getElementById('test-player').style.display = 'none';
    document.getElementById('test-results').style.display = 'none';
    goHome();
}

/**
 * Opens or closes the slide-out sidebar navigation menu
 * @param {boolean} isOpen 
 */
function toggleSidebar(isOpen) {
    const sidebar = document.getElementById('sidebar-menu');
    const overlay = document.getElementById('sidebar-overlay');
    if (!sidebar || !overlay) return;
    
    if (isOpen) {
        overlay.style.display = "block";
        void overlay.offsetWidth; // Force reflow to ensure CSS transition triggers smoothly
        overlay.style.opacity = "1";
        sidebar.style.left = "0px";
    } else {
        sidebar.style.left = "-280px";
        overlay.style.opacity = "0";
        
        // Hide overlay container after fade-out transition completes
        setTimeout(() => {
            if (sidebar.style.left === "-280px") {
                overlay.style.display = "none";
            }
        }, 300);
    }
}

/**
 * Central routing processor executing actions called directly from sidebar navigation items
 * @param {string} actionType - Identifies target route paths
 */
function handleSidebarAction(actionType) {
    toggleSidebar(false); // Cleanly stow drawer panels out of frame first
    
    // 🎯 CASE 1: ROUTE ROUTINES TO RANDOM GENERATION ENGINE
    if (actionType === 'test') {
        startRandomTest(10);
    } 
    // 🎯 CASE 2: ROUTE SYSTEM TO SAVED BOOKMARKS VIEWER CAROUSEL
    else if (actionType === 'bookmarks') {
        if (!bookmarkedCards || bookmarkedCards.length === 0) {
            showAppAlert("სანიშნეების სია ცარიელია! მონიშნეთ ბარათები ვარსკვლავით.");
            return;
        }  
        
        currentStack = [...bookmarkedCards];
        currentIndex = 0;
        
        document.getElementById('menu').style.display = 'none';
        document.getElementById('player').style.display = 'block';
        if (document.getElementById('test-player')) {
            document.getElementById('test-player').style.display = 'none';
        }
        if (document.getElementById('test-results')) {
            document.getElementById('test-results').style.display = 'none';
        }
        
        document.getElementById('category-title').innerText = "⭐ ჩემი სანიშნეები";
        updateCard();
    }
}

/**
 * Serves app alert message down into structural modal overlay templates
 * @param {string} message - Text context targeted for structural distribution
 */
function showAppAlert(message) {
    const alertText = document.getElementById('app-alert-text');
    const alertModal = document.getElementById('app-alert-modal');
    if (alertText && alertModal) {
        alertText.innerText = message;
        alertModal.style.display = 'flex';
    }
}

/**
 * Removes custom alert box overlay structures out of layout rendering frames
 */
function closeAppAlert() {
    const alertModal = document.getElementById('app-alert-modal');
    if (alertModal) {
        alertModal.style.display = 'none';
    }
}

// =========================================================================
// GESTURE ENGINE: MOBILE TOUCH EVENTS WITH VISUAL SHUFFLE ANIMATION
// =========================================================================
let touchStartX = 0;
let touchEndX = 0;

function setupSwipeGestures(cardElement) {
    cardElement.removeEventListener('touchstart', handleTouchStart);
    cardElement.removeEventListener('touchend', handleTouchEnd);

    cardElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    cardElement.addEventListener('touchend', handleTouchEnd, { passive: true });
}

function handleTouchStart(event) {
    touchStartX = event.changedTouches[0].screenX;
}

function handleTouchEnd(event) {
    touchEndX = event.changedTouches[0].screenX;
    handleSwipeThreshold();
}

function handleSwipeThreshold() {
    const swipeThreshold = 60; // Minimum distance in pixels
    const swipeDistance = touchEndX - touchStartX;

    // Guard against running shifts if overlay interaction fields are active
    const tModal = document.getElementById('theory-modal');
    const taskModal = document.getElementById('task-modal');
    if ((tModal && tModal.style.display === 'block') || (taskModal && taskModal.style.display === 'block')) {
        return;
    }

    const flashcard = document.querySelector('.flashcard');
    if (!flashcard) return;

    if (swipeDistance < -swipeThreshold) {
        // ➡️ Swiped Left: Animate out to the left
        animateAndChangeCard(flashcard, 'left', nextCard);
    } else if (swipeDistance > swipeThreshold) {
        // ⬅️ Swiped Right: Animate out to the right
        animateAndChangeCard(flashcard, 'right', prevCard);
    }
}

// =========================================================================
// DEVELOPER UTILITIES: FEEDBACK & SUPPORT
// =========================================================================

/**
 * Automatically captures active card details and opens an email client to report a bug
 */
function openErrorReport() {
    if (currentStack.length === 0) {
        showAppAlert("აქტიური ბარათი ვერ მოიძებნა.");
        return;
    }

    const currentCard = currentStack[currentIndex];
    const categoryTitle = document.getElementById('category-title')?.innerText || "უცნობი კატეგორია";
    
    // Clean string format for email body
    const emailTo = "mathcards.info@gmail.com"; // 📧 Replace with your actual email address
    const subject = encodeURIComponent(`შეცდომა მათემატიკის ბარათებში: ${categoryTitle}`);
    const body = encodeURIComponent(
        `გამარჯობა,\n\nაღმოჩენილია შეცდომა კატეგორიაში: ${categoryTitle}\n` +
        `მიმდინარე კითხვის ინდექსი: ${currentIndex + 1}\n` +
        `კითხვის ტექსტი: ${currentCard.q}\n\n` +
        `აღწერა (გთხოვთ მიუთითოთ რა არის არასწორი): \n`
    );

    // Launch native mail client with automated fields pre-filled
    window.location.href = `mailto:${emailTo}?subject=${subject}&body=${body}`;
}

/**
 * Serves donation or support coordinates via the app's native modal layout
 */
function openDonateModal() {
    // You can customize this message with your personal donation profile link or bank details
    const supportMessage = 
        "თუ აპლიკაცია გეხმარებათ მათემატიკის სწავლაში და გსურთ დეველოპერს მადლობა გადაუხადოთ, " +
        "შეგიძლიათ მხარი დაუჭიროთ პროექტს:\n\n" +
        "☕ TBC / BOG: [ჩაწერე შენი IBAN ან ანგარიშის ნომერი]\n" +
        "Paypal: [შენი ლინკი]";
        
    showAppAlert(supportMessage);
}

function animateAndChangeCard(cardElement, direction, changeCardStateFunction) {
    // 1. Prepare fast transitions for the exit
    cardElement.style.transition = 'transform 0.25s ease, opacity 0.25s ease';
    
    // 2. Throw the card off-screen in the correct direction
    const shiftX = direction === 'left' ? '-120%' : '120%';
    cardElement.style.transform = `translateX(${shiftX}) rotate(${direction === 'left' ? '-10deg' : '10deg'})`;
    cardElement.style.opacity = '0';

    // 3. Wait for the exit animation to finish
    setTimeout(() => {
        // Cut off transitions temporarily so changes happen invisibly
        cardElement.style.transition = 'none';
        
        // Load the actual next/prev data state
        changeCardStateFunction(); 
        
        // Reposition the card on the opposite side off-screen immediately
        const resetX = direction === 'left' ? '120%' : '-120%';
        cardElement.style.transform = `translateX(${resetX})`;

        // 4. Force a tiny DOM layout calculation pause, then slide it beautifully back to center
        requestAnimationFrame(() => {
            setTimeout(() => {
                // Re-enable smooth transitions for sliding in
                cardElement.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.15), opacity 0.3s ease';
                cardElement.style.transform = 'translateX(0) rotate(0deg)';
                cardElement.style.opacity = '1';
                
                // 🛠️ FIX: Clean up inline styles completely after slide-in finishes (300ms)
                // This unlocks the element so your standard CSS flip mechanics can work flawlessly!
                setTimeout(() => {
                    cardElement.style.transform = '';
                    cardElement.style.transition = '';
                    cardElement.style.opacity = '';
                }, 300); 

            }, 20);
        });
    }, 250);
}

// ==========================================
// არითმეტიკული სავარჯიშოების გენერატორი
// ==========================================

// დამხმარე ფუნქცია შემთხვევითი მთელი რიცხვის მისაღებად [min, max] ინტერვალში
function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// უდიდესი საერთო გამყოფი (უსგ)
function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
}

// უმცირესი საერთო ჯერადი (უსჯ)
function lcm(a, b) {
    return (a * b) / gcd(a, b);
}

// მთავარი ფუნქცია, რომელსაც HTML-იდან იძახებს generateNewSkillTask()
window.generateSkillTask = function(skill) {
    switch (skill) {
        case 'primeFactors': return genPrimeFactors();
        case 'primeProduct': return genPrimeProduct();
        case 'expandedForm': return genExpandedForm();
        case 'gcd': return genGCD();
        case 'lcm': return genLCM();
        case 'mixedToImproper': return genMixedToImproper();
        case 'improperToMixed': return genImproperToMixed();
        case 'fractionToDecimal': return genFractionToDecimal();
        case 'decimalToFraction': return genFractionToDecimal(); // Reuse
        case 'compareFractions': return genCompareFractions();
        case 'commonDenominator': return genCommonDenominator();
        case 'sameDenomAddSub': return genSameDenomAddSub();
        case 'diffDenomAddSub': return genDiffDenomAddSub();
        case 'mixedAddSub': return genMixedAddSub();
        case 'multiplyFractions': return genMultiplyFractions();
        case 'divideFractions': return genDivideFractions();
        case 'mixedMultDiv': return genMixedMultDiv();
        case 'decimalAddSub': return genDecimalAddSub();
        case 'decimalMult': return genDecimalMult();
        case 'decimalDiv': return genDecimalDiv();
        case 'orderOperations': return genOrderOperations();
        case 'decToBin': return genDecToBin();
        case 'binToDec': return genBinToDec();
        case 'logarithm': return genLogarithm();
        default:
            return {
                q: "ამ უნარის გენერატორი შემუშავების პროცესშია.",
                a: "error loading answer..."
            };
    }
};

// ------------------------------------------
// კონკრეტული უნარების გენერატორები
// ------------------------------------------

// 1. მარტივ მამრავლებად დაშლა
function genPrimeFactors() {
    const primes = [2, 3, 5, 7, 11];
    let num = 1;
    let factors = [];
    const count = getRandomInt(2, 4);
    
    for (let i = 0; i < count; i++) {
        const p = primes[getRandomInt(0, primes.length - 1)];
        factors.push(p);
        num *= p;
    }
    
    factors.sort((a, b) => a - b);
    
    return {
        q: `დაშალეთ მარტივ მამრავლებად რიცხვი: $${num}$`,
        a: `$${num} = ${factors.join(' \\cdot ')}$`
    };
}

// 2. ჩაწერა მარტივი მამრავლების ხარისხების ნამრავლის სახით
function genPrimeProduct() {
    const num = getRandomInt(20, 100);
    let temp = num;
    let map = {};
    let d = 2;
    
    while (temp > 1) {
        while (temp % d === 0) {
            map[d] = (map[d] || 0) + 1;
            temp /= d;
        }
        d++;
        if (d * d > temp) {
            if (temp > 1) {
                map[temp] = (map[temp] || 0) + 1;
                break;
            }
        }
    }

    let resultArr = [];
    for (let prime in map) {
        if (map[prime] === 1) {
            resultArr.push(`${prime}`);
        } else {
            resultArr.push(`${prime}^${map[prime]}`);
        }
    }

    return {
        q: `ჩაწერეთ $${num}$ მარტივი მამრავლების ნამრავლის სახით:`,
        a: `$${num} = ${resultArr.join(' \\cdot ')}$`
    };
}

// 3. გაშლილი სახე ათობით სისტემაში
function genExpandedForm() {
    const num = getRandomInt(100, 9999);
    const str = num.toString();
    const len = str.length;
    let parts = [];

    for (let i = 0; i < len; i++) {
        const digit = parseInt(str[i]);
        if (digit !== 0) {
            const power = len - 1 - i;
            if (power === 0) {
                parts.push(`${digit}`);
            } else {
                parts.push(`${digit} \\cdot 10^{${power}}`);
            }
        }
    }

    return {
        q: `ჩაწერეთ რიცხვი $${num}$ გაშლილი სახით:`,
        a: `$${num} = ${parts.join(' + ')}$`
    };
}

// 4. უდიდესი საერთო გამყოფი (უსგ)
function genGCD() {
    const g = getRandomInt(2, 12);
    const a = g * getRandomInt(2, 9);
    let b = g * getRandomInt(2, 9);
    while (gcd(a, b) !== g) {
        b = g * getRandomInt(2, 9);
    }

    return {
        q: `იპოვეთ $${a}$-ისა და $${b}$-ის უდიდესი საერთო გამყოფი (უსგ):`,
        a: `$$\\text{უსგ}(${a}, ${b}) = ${g}$$`
    };
}

// 5. უმცირესი საერთო ჯერადი (უსჯ)
function genLCM() {
    const a = getRandomInt(3, 12);
    let b = getRandomInt(3, 12);
    while (a === b) {
        b = getRandomInt(3, 12);
    }
    const ans = lcm(a, b);

    return {
        q: `იპოვეთ $${a}$-ისა და $${b}$-ის უმცირესი საერთო ჯერადი (უსჯ):`,
        a: `$$\\text{უსჯ}(${a}, ${b}) = ${ans}$$`
    };
}

// 6. შერეული რიცხვის გადაქცევა არაწესიერ წილადად
function genMixedToImproper() {
    const w = getRandomInt(1, 8);
    const d = getRandomInt(3, 9);
    const n = getRandomInt(1, d - 1);
    const top = w * d + n;

    return {
        q: `გადააქციეთ შერეული რიცხვი $${w}\\frac{${n}}{${d}}$ არაწესიერ წილადად:`,
        a: `$$\\frac{${top}}{${d}}$$`
    };
}

// 7. არაწესიერი წილადის გადაქცევა შერეულ წილადად
function genImproperToMixed() {
    const d = getRandomInt(3, 9);
    const w = getRandomInt(1, 7);
    const n = getRandomInt(1, d - 1);
    const top = w * d + n;

    return {
        q: `გადააქციეთ არაწესიერი წილადი $\\frac{${top}}{${d}}$ შერეულ რიცხვად:`,
        a: `$$${w}\\frac{${n}}{${d}}$$`
    };
}

// 8. წილადის გადაყვანა ათწილადში
function genFractionToDecimal() {
    const denoms = [2, 4, 5, 8, 10, 20, 25, 50];
    const d = denoms[getRandomInt(0, denoms.length - 1)];
    let n = getRandomInt(1, d - 1);
    while (gcd(n, d) > 1) {
        n = getRandomInt(1, d - 1);
    }
    const val = (n / d).toString();

    return {
        q: `გადაიყვანეთ წილადი $\\frac{${n}}{${d}}$ ათწილადში:`,
        a: `$${val}$`
    };
}

// 10. წილადების შედარება
function genCompareFractions() {
    const d1 = getRandomInt(3, 9);
    const d2 = getRandomInt(3, 9);
    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);

    const val1 = n1 / d1;
    const val2 = n2 / d2;
    
    let sign = "=";
    if (val1 > val2) sign = ">";
    if (val1 < val2) sign = "<";

    return {
        q: `შეადარეთ წილადები: $\\frac{${n1}}{${d1}}$ და $\\frac{${n2}}{${d2}}$`,
        a: `$$\\frac{${n1}}{${d1}} ${sign} \\frac{${n2}}{${d2}}$$`
    };
}

// 11. წილადების გაერთმნიშვნელიანება
function genCommonDenominator() {
    const d1 = getRandomInt(2, 6);
    let d2 = getRandomInt(2, 6);
    while (d1 === d2) d2 = getRandomInt(2, 6);

    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);
    const commonD = lcm(d1, d2);

    const newN1 = n1 * (commonD / d1);
    const newN2 = n2 * (commonD / d2);

    return {
        q: `მიიყვანეთ საერთო მნიშვნელობამდე წილადები: $\\frac{${n1}}{${d1}}$ და $\\frac{${n2}}{${d2}}$`,
        a: `$$\\frac{${newN1}}{${commonD}} \\quad \\text{და} \\quad \\frac{${newN2}}{${commonD}}$$`
    };
}

// 12. საერთომნიშვნელიანი წილადების შეკრება/გამოკლება
function genSameDenomAddSub() {
    const d = getRandomInt(4, 12);
    const isAdd = Math.random() > 0.5;
    const n1 = getRandomInt(1, d - 1);
    const n2 = getRandomInt(1, isAdd ? d - 1 : n1);

    const numRes = isAdd ? n1 + n2 : n1 - n2;
    const op = isAdd ? '+' : '-';

    const g = gcd(Math.abs(numRes), d);
    const finalN = numRes / g;
    const finalD = d / g;

    let ansStr = finalD === 1 ? `$${finalN}$` : `$$\\frac{${finalN}}{${finalD}}$$`;
    if (finalN === 0) ansStr = `$0$`;

    return {
        q: `გამოთვალეთ: $\\frac{${n1}}{${d}} ${op} \\frac{${n2}}{${d}}$`,
        a: ansStr
    };
}

// 13. სხვადასხვამნიშვნელიანი წილადების შეკრება/გამოკლება
function genDiffDenomAddSub() {
    const d1 = getRandomInt(2, 6);
    let d2 = getRandomInt(2, 6);
    while (d1 === d2) d2 = getRandomInt(2, 6);

    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);
    const isAdd = Math.random() > 0.5;

    const commonD = lcm(d1, d2);
    const numRes = isAdd ? (n1 * (commonD / d1) + n2 * (commonD / d2)) : (n1 * (commonD / d1) - n2 * (commonD / d2));
    
    const g = gcd(Math.abs(numRes), commonD);
    const finalN = numRes / g;
    const finalD = commonD / g;

    const op = isAdd ? '+' : '-';

    return {
        q: `იპოვეთ გამოსახულების მნიშვნელობა: $\\frac{${n1}}{${d1}} ${op} \\frac{${n2}}{${d2}}$`,
        a: finalD === 1 ? `$${finalN}$` : `$$\\frac{${finalN}}{${finalD}}$$`
    };
}

// 14. შერეული რიცხვების შეკრება და გამოკლება
function genMixedAddSub() {
    const w1 = getRandomInt(1, 5);
    const w2 = getRandomInt(1, 5);
    const d1 = getRandomInt(2, 5);
    let d2 = getRandomInt(2, 5);

    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);
    const isAdd = Math.random() > 0.5;

    const top1 = w1 * d1 + n1;
    const top2 = w2 * d2 + n2;
    const commonD = lcm(d1, d2);

    let numRes = isAdd 
        ? (top1 * (commonD / d1) + top2 * (commonD / d2)) 
        : (top1 * (commonD / d1) - top2 * (commonD / d2));

    if (!isAdd && numRes < 0) {
        // დარწმუნდეთ, რომ პასუხი დადებითია გამოკლებისას
        return genMixedAddSub();
    }

    const g = gcd(Math.abs(numRes), commonD);
    const finalN = numRes / g;
    const finalD = commonD / g;

    const op = isAdd ? '+' : '-';
    
    // გადავიყვანოთ პასუხი შერეულ წილადად
    const ansW = Math.floor(finalN / finalD);
    const ansRem = finalN % finalD;
    
    let ansStr = `$${ansW}$`;
    if (ansRem > 0) {
        ansStr = ansW > 0 ? `$$${ansW}\\frac{${ansRem}}{${finalD}}$$` : `$$\\frac{${ansRem}}{${finalD}}$$`;
    }

    return {
        q: `გამოთვალეთ: $${w1}\\frac{${n1}}{${d1}} ${op} ${w2}\\frac{${n2}}{${d2}}$`,
        a: ansStr
    };
}

// 15. წილადების გამრავლება
function genMultiplyFractions() {
    const d1 = getRandomInt(2, 8);
    const d2 = getRandomInt(2, 8);
    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);

    const num = n1 * n2;
    const den = d1 * d2;
    const g = gcd(num, den);

    const finalN = num / g;
    const finalD = den / g;

    return {
        q: `იპოვეთ ნამრავლი: $\\frac{${n1}}{${d1}} \\cdot \\frac{${n2}}{${d2}}$`,
        a: finalD === 1 ? `$${finalN}$` : `$$\\frac{${finalN}}{${finalD}}$$`
    };
}

// 16. წილადების გაყოფა
function genDivideFractions() {
    const d1 = getRandomInt(2, 8);
    const d2 = getRandomInt(2, 8);
    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);

    const num = n1 * d2;
    const den = d1 * n2;
    const g = gcd(num, den);

    const finalN = num / g;
    const finalD = den / g;

    return {
        q: `გამოთვალეთ: $\\frac{${n1}}{${d1}} : \\frac{${n2}}{${d2}}$`,
        a: finalD === 1 ? `$${finalN}$` : `$$\\frac{${finalN}}{${finalD}}$$`
    };
}

// 17. შერეული რიცხვების გამრავლება და გაყოფა
function genMixedMultDiv() {
    const w1 = getRandomInt(1, 4);
    const w2 = getRandomInt(1, 4);
    const d1 = getRandomInt(2, 5);
    const d2 = getRandomInt(2, 5);
    const n1 = getRandomInt(1, d1 - 1);
    const n2 = getRandomInt(1, d2 - 1);

    const isMult = Math.random() > 0.5;
    const top1 = w1 * d1 + n1;
    const top2 = w2 * d2 + n2;

    const num = isMult ? top1 * top2 : top1 * d2;
    const den = isMult ? d1 * d2 : d1 * top2;

    const g = gcd(num, den);
    const finalN = num / g;
    const finalD = den / g;

    const op = isMult ? '\\cdot' : ':';
    
    const ansW = Math.floor(finalN / finalD);
    const ansRem = finalN % finalD;
    
    let ansStr = `$${ansW}$`;
    if (ansRem > 0) {
        ansStr = ansW > 0 ? `$$${ansW}\\frac{${ansRem}}{${finalD}}$$` : `$$\\frac{${ansRem}}{${finalD}}$$`;
    }

    return {
        q: `გამოთვალეთ: $${w1}\\frac{${n1}}{${d1}} ${op} ${w2}\\frac{${n2}}{${d2}}$`,
        a: ansStr
    };
}

// 18. ათწილადების შეკრება და გამოკლება
function genDecimalAddSub() {
    const isAdd = Math.random() > 0.5;
    const a = (getRandomInt(10, 999) / 100).toFixed(2);
    let b = (getRandomInt(10, 999) / 100).toFixed(2);

    if (!isAdd && parseFloat(a) < parseFloat(b)) {
        return genDecimalAddSub();
    }

    const res = isAdd ? (parseFloat(a) + parseFloat(b)).toFixed(2) : (parseFloat(a) - parseFloat(b)).toFixed(2);
    const op = isAdd ? '+' : '-';

    return {
        q: `გამოთვალეთ ქვეშმიწერით: $${a} ${op} ${b}$`,
        a: `$${res}$`
    };
}

// 19. ათწილადების გამრავლება
function genDecimalMult() {
    const a = (getRandomInt(11, 99) / 10).toFixed(1);
    const b = (getRandomInt(11, 99) / 10).toFixed(1);
    const res = (parseFloat(a) * parseFloat(b)).toFixed(2);

    return {
        q: `გამოთვალეთ ქვეშმიწერით: $${a} \\cdot ${b}$`,
        a: `$${res}$`
    };
}

// 20. ათწილადების გაყოფა
function genDecimalDiv() {
    const b = getRandomInt(2, 8);
    const res = (getRandomInt(11, 99) / 10).toFixed(1);
    const a = (parseFloat(res) * b).toFixed(1);

    return {
        q: `გამოთვალეთ ქვეშმიწერით: $${a} : ${b}$`,
        a: `$${res}$`
    };
}

// 21. მოქმედებათა თანმიმდევრობა
function genOrderOperations() {
    const a = getRandomInt(2, 9);
    const b = getRandomInt(2, 9);
    const c = getRandomInt(2, 9);
    const d = getRandomInt(2, 9);

    const type = getRandomInt(1, 2);
    let qStr = "";
    let ans = 0;

    if (type === 1) {
        qStr = `$${a} + ${b} \\cdot (${c} + ${d})$`;
        ans = a + b * (c + d);
    } else {
        qStr = `$(${a} + ${b}) \\cdot ${c} - ${d}$`;
        ans = (a + b) * c - d;
    }

    return {
        q: `გამოთვალეთ გამოსახულების მნიშვნელობა მოქმედებათა თანმიმდევრობის დაცვით: ${qStr}`,
        a: `$${ans}$`
    };
}

// 22. ათობითიდან ორობითში გადაყვანა
function genDecToBin() {
    const num = getRandomInt(5, 50);
    const bin = num.toString(2);

    return {
        q: `გადაიყვანეთ რიცხვი $${num}_{10}$ ორობით სისტემაში:`,
        a: `$${bin}_2$`
    };
}

// 23. ორობითიდან ათობითში გადაყვანა
function genBinToDec() {
    const num = getRandomInt(5, 50);
    const bin = num.toString(2);

    return {
        q: `გადაიყვანეთ რიცხვი $${bin}_2$ ათობით სისტემაში:`,
        a: `$${num}_{10}$`
    };
}
// 24. რიცხვის ლოგარითმის გამოთვლა (გაუმჯობესებული ვერსია)
function genLogarithm() {
    const type = getRandomInt(1, 5);

    // 1. მაღალი მთელი ხარისხები (3-დან 6-მდე, 0/1/2-ის გარეშე)
    if (type === 1) {
        const options = [
            { b: 2, min: 3, max: 7 },   // 8 .. 128
            { b: 3, min: 3, max: 5 },   // 27 .. 243
            { b: 4, min: 3, max: 4 },   // 64, 256
            { b: 5, min: 3, max: 4 },   // 125, 625
            { b: 10, min: 3, max: 5 }   // 1000 .. 100000
        ];
        const pick = options[getRandomInt(0, options.length - 1)];
        const exp = getRandomInt(pick.min, pick.max);
        const val = Math.pow(pick.b, exp);
        return {
            q: `გამოთვალეთ ლოგარითმი: $\\log_{${pick.b}} ${val}$`,
            a: `$${exp}$`
        };
    }

    // 2. უარყოფითი ხარისხები (წილადი არგუმენტით)
    if (type === 2) {
        const bases = [2, 3, 4, 5, 6, 7];
        const b = bases[getRandomInt(0, bases.length - 1)];
        const maxExp = b <= 3 ? 4 : (b <= 5 ? 3 : 2);
        const exp = getRandomInt(2, maxExp);
        const denom = Math.pow(b, exp);
        return {
            q: `გამოთვალეთ ლოგარითმი: $\\log_{${b}} \\frac{1}{${denom}}$`,
            a: `$-${exp}$`
        };
    }

    // 3. ფესვები (წილადი პასუხით)
    if (type === 3) {
        const cases = [
            { q: '\\log_{2} \\sqrt{2}', a: '\\frac{1}{2}' },
            { q: '\\log_{2} \\sqrt{8}', a: '\\frac{3}{2}' },
            { q: '\\log_{2} \\sqrt[3]{4}', a: '\\frac{2}{3}' },
            { q: '\\log_{2} \\sqrt[3]{16}', a: '\\frac{4}{3}' },
            { q: '\\log_{3} \\sqrt{3}', a: '\\frac{1}{2}' },
            { q: '\\log_{3} \\sqrt{27}', a: '\\frac{3}{2}' },
            { q: '\\log_{3} \\sqrt[3]{9}', a: '\\frac{2}{3}' },
            { q: '\\log_{5} \\sqrt{5}', a: '\\frac{1}{2}' },
            { q: '\\log_{5} \\sqrt[3]{25}', a: '\\frac{2}{3}' },
            { q: '\\log_{10} \\sqrt{1000}', a: '\\frac{3}{2}' }
        ];
        const pick = cases[getRandomInt(0, cases.length - 1)];
        return {
            q: `გამოთვალეთ ლოგარითმი: $${pick.q}$`,
            a: `$${pick.a}$`
        };
    }

    // 4. საერთო ფუძეზე დასაყვანი შემთხვევები (მაგ: log_4 8, log_9 27, log_8 16)
    if (type === 4) {
        const cases = [
            { b: 4, v: 8, a: '\\frac{3}{2}' },
            { b: 8, v: 4, a: '\\frac{2}{3}' },
            { b: 8, v: 16, a: '\\frac{4}{3}' },
            { b: 16, v: 8, a: '\\frac{3}{4}' },
            { b: 4, v: 32, a: '\\frac{5}{2}' },
            { b: 9, v: 27, a: '\\frac{3}{2}' },
            { b: 27, v: 9, a: '\\frac{2}{3}' },
            { b: 27, v: 81, a: '\\frac{4}{3}' },
            { b: 25, v: 125, a: '\\frac{3}{2}' },
            { b: 125, v: 25, a: '\\frac{2}{3}' },
            { b: 4, v: '\\frac{1}{8}', a: '-\\frac{3}{2}' },
            { b: 9, v: '\\frac{1}{27}', a: '-\\frac{3}{2}' }
        ];
        const pick = cases[getRandomInt(0, cases.length - 1)];
        return {
            q: `გამოთვალეთ ლოგარითმი: $\\log_{${pick.b}} ${pick.v}$`,
            a: `$${pick.a}$`
        };
    }

    // 5. ათწილადი არგუმენტით
    const decCases = [
        { b: 10, v: '0.01', a: '-2' },
        { b: 10, v: '0.001', a: '-3' },
        { b: 10, v: '0.0001', a: '-4' },
        { b: 2, v: '0.5', a: '-1' },
        { b: 2, v: '0.25', a: '-2' },
        { b: 2, v: '0.125', a: '-3' },
        { b: 5, v: '0.2', a: '-1' },
        { b: 5, v: '0.04', a: '-2' },
        { b: '0.5', v: '8', a: '-3' },
        { b: '0.5', v: '16', a: '-4' },
        { b: '0.25', v: '2', a: '-\\frac{1}{2}' }
    ];
    const pick = decCases[getRandomInt(0, decCases.length - 1)];
    return {
        q: `გამოთვალეთ ლოგარითმი: $\\log_{${pick.b}} ${pick.v}$`,
        a: `$${pick.a}$`
    };
}

// ==========================================
// ალგებრული უნარების გენერატორი
// ==========================================

function openAlgebraSkillsModal() {
    toggleSidebar(false);
    document.getElementById('algebra-skills-modal').style.display = 'flex';
}

function closeAlgebraSkillsModal() {
    document.getElementById('algebra-skills-modal').style.display = 'none';
}

function toggleAlgGenTaskAnswer() {
    const ansEl = document.getElementById('alg-gen-task-a');
    const btnEl = document.getElementById('alg-gen-ans-toggle-btn');
    if (ansEl.style.display === 'none') {
        ansEl.style.display = 'block';
        btnEl.innerText = '🙈 პასუხის დამალვა';
    } else {
        ansEl.style.display = 'none';
        btnEl.innerText = '👁️ პასუხის ნახვა';
    }
}

function generateNewAlgebraTask() {
    const skill = document.getElementById('algebra-skill-select').value;
    const qEl = document.getElementById('alg-gen-task-q');
    const aEl = document.getElementById('alg-gen-task-a');
    const displayBox = document.getElementById('alg-gen-task-display');
    const btnEl = document.getElementById('alg-gen-ans-toggle-btn');

    aEl.style.display = 'none';
    btnEl.innerText = '👁️ პასუხის ნახვა';

    const task = generateAlgebraSkillTask(skill);
    qEl.innerHTML = task.q;
    aEl.innerHTML = task.a;

    displayBox.style.display = 'block';

    if (window.renderMathInElement) {
        renderMathInElement(displayBox, {
            delimiters: [
                {left: "$$", right: "$$", display: true},
                {left: "$", right: "$", display: false}
            ],
            throwOnError: false
        });
    }
}

function generateAlgebraSkillTask(skill) {
    switch (skill) {
        case 'oneStepEq': return genOneStepEq();
        case 'twoStepEq': return genTwoStepEq();
        case 'varsBothSides': return genVarsBothSides();
        case 'linearInequality': return genLinearInequality();
        case 'evalExpression': return genEvalExpression();
        case 'expandBinomials': return genExpandBinomials();
        case 'squareBinomial': return genSquareBinomial();
        case 'diffSquares': return genDiffSquares();
        case 'factorGCF': return genFactorGCF();
        case 'factorQuadraticSimple': return genFactorQuadraticSimple();
        case 'solveQuadraticFactoring': return genSolveQuadraticFactoring();
        case 'quadraticFormula': return genQuadraticFormula();
        case 'system2x2': return genSystem2x2();
        case 'trigSpecialAngles': return genTrigSpecialAngles();
        default:
            return { q: "გენერატორი მზადდება...", a: "" };
    }
}

// ------------------------------------------
// ალგებრული უნარების კონკრეტული ფუნქციები
// ------------------------------------------

// 1. ერთნაბიჯიანი წრფივი განტოლება
function genOneStepEq() {
    const a = getRandomInt(2, 9);
    const x = getRandomInt(-10, 10);
    const b = a * x;
    return {
        q: `ამოხსენით განტოლება: $${a}x = ${b}$`,
        a: `$x = ${x}$`
    };
}

// 2. ორნაბიჯიანი წრფივი განტოლება
function genTwoStepEq() {
    const a = getRandomInt(2, 8);
    const x = getRandomInt(-9, 9);
    const c = getRandomInt(-15, 15);
    const b = a * x + c;
    const sign = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
    return {
        q: `ამოხსენით განტოლება: $${a}x ${sign} = ${b}$`,
        a: `$x = ${x}$`
    };
}

// 3. განტოლება ცვლადით ორსავე მხარეს
function genVarsBothSides() {
    const x = getRandomInt(-8, 8);
    const a = getRandomInt(4, 9);
    let c = getRandomInt(1, 3);
    const b = getRandomInt(-10, 10);
    const d = (a - c) * x + b;
    
    const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
    const signD = d >= 0 ? `+ ${d}` : `- ${Math.abs(d)}`;

    return {
        q: `ამოხსენით განტოლება: $${a}x ${signB} = ${c}x ${signD}$`,
        a: `$x = ${x}$`
    };
}

// 4. წრფივი უტოლობის ამოხსნა
function genLinearInequality() {
    const a = getRandomInt(-5, 5);
    if (a === 0) return genLinearInequality();
    const x = getRandomInt(-6, 6);
    const b = getRandomInt(-10, 10);
    const c = a * x + b;
    
    const ops = ['>', '<', '\\ge', '\\le'];
    const op = ops[getRandomInt(0, 3)];

    // თუ a < 0, უტოლობის ნიშანი იცვლება
    let ansOp = op;
    if (a < 0) {
        if (op === '>') ansOp = '<';
        else if (op === '<') ansOp = '>';
        else if (op === '\\ge') ansOp = '\\le';
        else if (op === '\\le') ansOp = '\\ge';
    }

    const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;

    return {
        q: `ამოხსენით უტოლობა: $${a}x ${signB} ${op} ${c}$`,
        a: `$x ${ansOp} ${x}$`
    };
}

// 5. ალგებრული გამოსახულების მნიშვნელობა
function genEvalExpression() {
    const x = getRandomInt(-4, 5);
    const a = getRandomInt(2, 5);
    const b = getRandomInt(-6, 6);
    const c = getRandomInt(-10, 10);
    
    const res = a * x * x + b * x + c;
    const signB = b >= 0 ? `+ ${b}x` : `- ${Math.abs(b)}x`;
    const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;

    return {
        q: `იპოვეთ $${a}x^2 ${signB} ${signC}$ გამოსახულების მნიშვნელობა, როცა $x = ${x}$:`,
        a: `$${res}$`
    };
}

// 7. ორწევრების ნამრავლი (FOIL)
function genExpandBinomials() {
    const m = getRandomInt(-6, 6);
    const n = getRandomInt(-6, 6);
    if (m === 0 || n === 0) return genExpandBinomials();

    const b = m + n;
    const c = m * n;

    const signM = m > 0 ? `+ ${m}` : `- ${Math.abs(m)}`;
    const signN = n > 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
    const signB = b > 0 ? `+ ${b}x` : (b < 0 ? `- ${Math.abs(b)}x` : '');
    const signC = c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`;

    return {
        q: `გახსენით ფრჩხილები: $(x ${signM})(x ${signN})$`,
        a: `$x^2 ${signB} ${signC}$`
    };
}

// 8. ორწევრის კვადრატი
function genSquareBinomial() {
    const a = getRandomInt(2, 6);
    const isPlus = Math.random() > 0.5;
    const sign = isPlus ? '+' : '-';
    
    const mid = 2 * a;
    const sq = a * a;

    return {
        q: `გაშალეთ ფორმულის გამოყენებით: $(x ${sign} ${a})^2$`,
        a: `$x^2 ${sign} ${mid}x + ${sq}$`
    };
}

// 9. კვადრატების სხვაობა
function genDiffSquares() {
    const a = getRandomInt(2, 10);
    const sq = a * a;

    return {
        q: `გამოთვალეთ/ჩაწერეთ ნამრავლის სახით: $(x - ${a})(x + ${a})$`,
        a: `$x^2 - ${sq}$`
    };
}

// 10. საერთო მამრავლის გატანა
function genFactorGCF() {
    const gcf = getRandomInt(2, 6);
    const a = getRandomInt(2, 5);
    const b = getRandomInt(2, 5);
    
    const term1 = gcf * a;
    const term2 = gcf * b;

    return {
        q: `დაშალეთ მამრავლებად (გაიტანეთ საერთო მამრავლი): $${term1}x + ${term2}$`,
        a: `$${gcf}(${a}x + ${b})$`
    };
}

// 11. კვადრატული სამწევრის დაშლა (x^2 + bx + c)
function genFactorQuadraticSimple() {
    const r1 = getRandomInt(-7, 7);
    const r2 = getRandomInt(-7, 7);
    if (r1 === 0 || r2 === 0) return genFactorQuadraticSimple();

    const b = -(r1 + r2);
    const c = r1 * r2;

    const signB = b > 0 ? `+ ${b}x` : (b < 0 ? `- ${Math.abs(b)}x` : '');
    const signC = c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`;

    const sign1 = r1 > 0 ? `- ${r1}` : `+ ${Math.abs(r1)}`;
    const sign2 = r2 > 0 ? `- ${r2}` : `+ ${Math.abs(r2)}`;

    return {
        q: `დაშალეთ მამრავლებად: $x^2 ${signB} ${signC}$`,
        a: `$(x ${sign1})(x ${sign2})$`
    };
}

// 13. კვადრატული განტოლება დაშლით
function genSolveQuadraticFactoring() {
    const x1 = getRandomInt(-6, 6);
    let x2 = getRandomInt(-6, 6);
    while (x1 === x2) x2 = getRandomInt(-6, 6);

    const b = -(x1 + x2);
    const c = x1 * x2;

    const signB = b > 0 ? `+ ${b}x` : (b < 0 ? `- ${Math.abs(b)}x` : '');
    const signC = c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`;

    return {
        q: `ამოხსენით განტოლება: $x^2 ${signB} ${signC} = 0$`,
        a: `$x_1 = ${x1}, \\quad x_2 = ${x2}$`
    };
}

// 14. კვადრატული განტოლება დისკრიმინანტით
function genQuadraticFormula() {
    return genSolveQuadraticFactoring(); // იგივე ლოგიკა გამოიყენება სუფთა ფესვებისთვის
}

// 15. 2x2 განტოლებათა სისტემა
function genSystem2x2() {
    const x = getRandomInt(-5, 5);
    const y = getRandomInt(-5, 5);

    const a1 = getRandomInt(1, 4);
    const b1 = getRandomInt(1, 4);
    const c1 = a1 * x + b1 * y;

    const a2 = getRandomInt(1, 4);
    const b2 = -getRandomInt(1, 4);
    const c2 = a2 * x + b2 * y;

    const signB1 = b1 > 0 ? `+ ${b1}y` : `- ${Math.abs(b1)}y`;
    const signB2 = b2 > 0 ? `+ ${b2}y` : `- ${Math.abs(b2)}y`;

    return {
        q: `ამოხსენით სისტემა: $$\\begin{cases} ${a1}x ${signB1} = ${c1} \\\\ ${a2}x ${signB2} = ${c2} \\end{cases}$$`,
        a: `$x = ${x}, \\quad y = ${y}$`
    };
}

// 16. ტრიგონომეტრიული ფუნქციების მნიშვნელობები (sin, cos, tg)
function genTrigSpecialAngles() {
    const funcs = ['sin', 'cos', 'tg'];
    const func = funcs[getRandomInt(0, funcs.length - 1)];

    // ყველა საბაზისო და დაყვანის ფორმულის კუთხე (0°-დან 360°-მდე)
    const table = [
        { deg: 0,   sin: '0',                     cos: '1',                     tg: '0' },
        { deg: 30,  sin: '\\frac{1}{2}',          cos: '\\frac{\\sqrt{3}}{2}',  tg: '\\frac{\\sqrt{3}}{3}' },
        { deg: 45,  sin: '\\frac{\\sqrt{2}}{2}',  cos: '\\frac{\\sqrt{2}}{2}',  tg: '1' },
        { deg: 60,  sin: '\\frac{\\sqrt{3}}{2}',  cos: '\\frac{1}{2}',          tg: '\\sqrt{3}' },
        { deg: 90,  sin: '1',                     cos: '0',                     tg: null },
        { deg: 120, sin: '\\frac{\\sqrt{3}}{2}',  cos: '-\\frac{1}{2}',         tg: '-\\sqrt{3}' },
        { deg: 135, sin: '\\frac{\\sqrt{2}}{2}',  cos: '-\\frac{\\sqrt{2}}{2}', tg: '-1' },
        { deg: 150, sin: '\\frac{1}{2}',          cos: '-\\frac{\\sqrt{3}}{2}', tg: '-\\frac{\\sqrt{3}}{3}' },
        { deg: 180, sin: '0',                     cos: '-1',                    tg: '0' },
        { deg: 210, sin: '-\\frac{1}{2}',         cos: '-\\frac{\\sqrt{3}}{2}', tg: '\\frac{\\sqrt{3}}{3}' },
        { deg: 225, sin: '-\\frac{\\sqrt{2}}{2}', cos: '-\\frac{\\sqrt{2}}{2}', tg: '1' },
        { deg: 240, sin: '-\\frac{\\sqrt{3}}{2}', cos: '-\\frac{1}{2}',         tg: '\\sqrt{3}' },
        { deg: 270, sin: '-1',                    cos: '0',                     tg: null },
        { deg: 300, sin: '-\\frac{\\sqrt{3}}{2}', cos: '\\frac{1}{2}',          tg: '-\\sqrt{3}' },
        { deg: 315, sin: '-\\frac{\\sqrt{2}}{2}', cos: '\\frac{\\sqrt{2}}{2}',  tg: '-1' },
        { deg: 330, sin: '-\\frac{1}{2}',         cos: '\\frac{\\sqrt{3}}{2}',  tg: '-\\frac{\\sqrt{3}}{3}' },
        { deg: 360, sin: '0',                     cos: '1',                     tg: '0' }
    ];

    // გამოვრიცხოთ განუსაზღვრელი მნიშვნელობები (tg 90°, tg 270°)
    const validAngles = table.filter(row => row[func] !== null);
    const pick = validAngles[getRandomInt(0, validAngles.length - 1)];

    // ~25% შემთხვევაში ვაჩვენოთ უარყოფითი ან 360°-ზე მეტი კუთხე
    let displayDeg = pick.deg;
    const roll = Math.random();
    if (pick.deg > 0 && pick.deg < 360) {
        if (roll < 0.15) {
            displayDeg = pick.deg - 360; // მაგ: 300° -> -60°
        } else if (roll < 0.25) {
            displayDeg = pick.deg + 360; // მაგ: 30° -> 390°
        }
    }

    const latexFunc = func === 'tg' ? '\\operatorname{tg}' : `\\${func}`;

    return {
        q: `გამოთვალეთ: $${latexFunc} ${displayDeg}^{\\circ}$`,
        a: `$${pick[func]}$`
    };
}
// ==========================================
// სამუშაო დაფის (Scratchpad) ლოგიკა
// ==========================================

let scratchCanvas, scratchCtx, isDrawing = false;
let currentPenColor = '#1e293b';

function openScratchpad() {
    const modal = document.getElementById('scratchpad-modal');
    modal.style.display = 'flex';
    
    if (!scratchCanvas) {
        scratchCanvas = document.getElementById('scratchpad-canvas');
        scratchCtx = scratchCanvas.getContext('2d');
        
        // Canvas-ის რეალური ზომის მორგება
        scratchCanvas.width = scratchCanvas.offsetWidth;
        scratchCanvas.height = scratchCanvas.offsetHeight;
        
        // Mouse Events
        scratchCanvas.addEventListener('mousedown', startScratchDraw);
        scratchCanvas.addEventListener('mouseup', stopScratchDraw);
        scratchCanvas.addEventListener('mousemove', scratchDraw);
        scratchCanvas.addEventListener('mouseleave', stopScratchDraw);
        
        // Touch Events (iPad / Phone / Stylus)
        scratchCanvas.addEventListener('touchstart', (e) => { 
            startScratchDraw(e.touches[0]); 
            e.preventDefault(); 
        });
        scratchCanvas.addEventListener('touchend', stopScratchDraw);
        scratchCanvas.addEventListener('touchmove', (e) => { 
            scratchDraw(e.touches[0]); 
            e.preventDefault(); 
        });
    }
}

function closeScratchpad() {
    document.getElementById('scratchpad-modal').style.display = 'none';
}

function startScratchDraw(e) {
    isDrawing = true;
    scratchCtx.beginPath();
    const rect = scratchCanvas.getBoundingClientRect();
    scratchCtx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
}

function stopScratchDraw() {
    isDrawing = false;
    scratchCtx.beginPath();
}

function scratchDraw(e) {
    if (!isDrawing) return;
    const rect = scratchCanvas.getBoundingClientRect();
    
    scratchCtx.lineWidth = 3;
    scratchCtx.lineCap = 'round';
    scratchCtx.strokeStyle = currentPenColor;
    
    scratchCtx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    scratchCtx.stroke();
    scratchCtx.beginPath();
    scratchCtx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
}

function setPenColor(color) {
    currentPenColor = color;
}

function clearScratchpad() {
    if (scratchCtx && scratchCanvas) {
        scratchCtx.clearRect(0, 0, scratchCanvas.width, scratchCanvas.height);
    }
}


// 7. AUTOMATED FILE DATA INITIALIZATION TRIGGER
loadData();