class Server {
  constructor(id, parentEl) {
    this.id = id;
    this.capacity = 10;
    this.queue = [];
    this.processingSpeed = 1000; // ms per request
    this.isProcessing = false;
    this.totalProcessed = 0;
    
    this.el = this.createHTMLElement(parentEl);
    this.updateUI();
  }

  createHTMLElement(parentEl) {
    const el = document.createElement('div');
    el.className = 'server-node';
    el.innerHTML = `
      <div class="server-header">
        <div class="server-id">
          <div class="health-dot" id="health-${this.id}"></div>
          Server 0${this.id + 1}
        </div>
        <div class="server-stats">
          <span id="load-${this.id}">0% Load</span>
        </div>
      </div>
      <div class="server-body">
        <div class="queue-visualization" id="queue-${this.id}">
          ${Array(this.capacity).fill('<div class="queue-slot"></div>').join('')}
        </div>
        <div class="server-stats">
          Total Processed: <span id="processed-${this.id}">0</span>
        </div>
      </div>
    `;
    parentEl.appendChild(el);
    return el;
  }

  addRequest(req) {
    if (this.queue.length >= this.capacity) {
      return false; // Dropped
    }
    this.queue.push(req);
    this.updateUI();
    if (!this.isProcessing) {
      this.processNext();
    }
    return true; // Accepted
  }

  processNext() {
    if (this.queue.length === 0) {
      this.isProcessing = false;
      this.el.classList.remove('active-processing');
      this.updateUI();
      return;
    }

    this.isProcessing = true;
    this.el.classList.add('active-processing');
    
    // Simulate processing time
    setTimeout(() => {
      this.queue.shift(); // Remove processed request
      this.totalProcessed++;
      this.updateUI();
      this.processNext();
    }, this.processingSpeed);
  }

  updateUI() {
    const queueVisual = this.el.querySelector(`#queue-${this.id}`);
    const slots = queueVisual.querySelectorAll('.queue-slot');
    
    slots.forEach((slot, index) => {
      if (index < this.queue.length) {
        slot.classList.add('filled');
      } else {
        slot.classList.remove('filled');
      }
    });

    const loadSpan = this.el.querySelector(`#load-${this.id}`);
    const loadPercent = Math.round((this.queue.length / this.capacity) * 100);
    loadSpan.textContent = `${loadPercent}% Load`;

    const processedSpan = this.el.querySelector(`#processed-${this.id}`);
    processedSpan.textContent = this.totalProcessed;

    const healthDot = this.el.querySelector(`#health-${this.id}`);
    if (loadPercent < 50) {
      healthDot.style.backgroundColor = 'var(--server-health-good)';
    } else if (loadPercent < 80) {
      healthDot.style.backgroundColor = 'var(--server-health-warn)';
    } else {
      healthDot.style.backgroundColor = 'var(--server-health-critical)';
    }
  }

  destroy() {
    this.el.remove();
  }
}

class Simulator {
  constructor() {
    this.servers = [];
    this.algorithm = 'round-robin';
    this.requestRate = 5; // requests per second
    this.isRunning = false;
    
    this.stats = {
      total: 0,
      processed: 0,
      dropped: 0
    };

    this.lastRRIndex = 0;
    this.intervalId = null;

    this.domConfig = {
      serversContainer: document.getElementById('servers-container'),
      particlesLayer: document.getElementById('particles-layer'),
      lbNode: document.getElementById('load-balancer'),
      statTotal: document.getElementById('stat-total'),
      statEfficiency: document.getElementById('stat-efficiency'),
      statDropped: document.getElementById('stat-dropped')
    };
  }

  init(initialCount, algo) {
    this.algorithm = algo;
    this.updateServerCount(initialCount);
  }

  start() {
    this.isRunning = true;
    this.scheduleNextRequest();
  }

  pause() {
    this.isRunning = false;
    if (this.intervalId) {
      clearTimeout(this.intervalId);
      this.intervalId = null;
    }
  }

  reset() {
    this.pause();
    this.stats = { total: 0, processed: 0, dropped: 0 };
    this.lastRRIndex = 0;
    this.updateUIStats();
    
    // Reset servers
    const currentCount = this.servers.length;
    this.servers.forEach(s => s.destroy());
    this.servers = [];
    this.updateServerCount(currentCount);

    if (this.isRunning) this.start();
  }

  scheduleNextRequest() {
    if (!this.isRunning) return;
    
    const delay = 1000 / this.requestRate;
    
    this.intervalId = setTimeout(() => {
      this.generateRequest();
      this.scheduleNextRequest();
    }, delay);
  }

  updateServerCount(count) {
    const current = this.servers.length;
    if (count > current) {
      for (let i = current; i < count; i++) {
        this.servers.push(new Server(i, this.domConfig.serversContainer));
      }
    } else if (count < current) {
      for (let i = current - 1; i >= count; i--) {
        this.servers[i].destroy();
        this.servers.pop();
      }
    }
  }

  setAlgorithm(algo) {
    this.algorithm = algo;
    this.lastRRIndex = 0;
  }

  setRequestRate(rate) {
    this.requestRate = rate;
  }

  generateRequest() {
    this.stats.total++;
    this.updateUIStats();

    // Pulse LB node
    this.domConfig.lbNode.classList.add('processing');
    setTimeout(() => this.domConfig.lbNode.classList.remove('processing'), 150);

    const targetServer = this.routeRequest();
    this.animateParticle(targetServer);
  }

  routeRequest() {
    if (this.servers.length === 0) return null;

    let server;
    switch (this.algorithm) {
      case 'round-robin':
        server = this.servers[this.lastRRIndex];
        this.lastRRIndex = (this.lastRRIndex + 1) % this.servers.length;
        return server;

      case 'least-connections':
        return this.servers.reduce((min, s) => s.queue.length < min.queue.length ? s : min, this.servers[0]);

      case 'random':
        const rIndex = Math.floor(Math.random() * this.servers.length);
        return this.servers[rIndex];

      default:
        return this.servers[0];
    }
  }

  animateParticle(targetServer) {
    // If we have no servers, just handle drop logic immediately
    if (!targetServer) {
        this.handleDrop(document.createElement('div')); // fake particle
        return;
    }
    
    // To resolve positioning, wait a tiny bit to make sure DOM is updated
    requestAnimationFrame(() => {
        // Double check bounds just in case
        if (!this.domConfig.lbNode || !targetServer.el) return;
        
        const lbRect = this.domConfig.lbNode.getBoundingClientRect();
        const startX = lbRect.left + lbRect.width / 2;
        const startY = lbRect.top + lbRect.height / 2;

        const particle = document.createElement('div');
        particle.className = 'network-particle';
        particle.style.left = `${startX}px`;
        particle.style.top = `${startY}px`;
        this.domConfig.particlesLayer.appendChild(particle);

        requestAnimationFrame(() => {
            const serverRect = targetServer.el.getBoundingClientRect();
            // Fallback to absolute positioned coordinates if getBoundingClientRect fails
            const endX = serverRect.left > 0 ? serverRect.left + 24 : window.innerWidth / 2 + 300; 
            const endY = serverRect.top > 0 ? serverRect.top + serverRect.height / 2 : window.innerHeight / 2;

            particle.style.left = `${endX}px`;
            particle.style.top = `${endY}px`;

            // Wait for CSS transition
            setTimeout(() => {
                const accepted = targetServer.addRequest({ id: this.stats.total });
                if (accepted) {
                    particle.remove();
                    this.stats.processed++;
                } else {
                    this.handleDrop(particle);
                }
                this.updateUIStats();
            }, 500); // matches CSS transition time
        });
    });
  }

  handleDrop(particle) {
    this.stats.dropped++;
    if(particle.classList) {
        particle.classList.add('dropped');
        setTimeout(() => particle.remove(), 400); // Matches dropping animation
    }
  }

  updateUIStats() {
    this.domConfig.statTotal.textContent = this.stats.total;
    this.domConfig.statDropped.textContent = this.stats.dropped;
    
    const eff = this.stats.total === 0 ? 100 : Math.round(((this.stats.total - this.stats.dropped) / this.stats.total) * 100);
    this.domConfig.statEfficiency.textContent = `${eff}%`;
    
    if (eff < 90) {
      this.domConfig.statEfficiency.className = 'error-text';
    } else {
      this.domConfig.statEfficiency.className = '';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const toggleBtn = document.getElementById('toggle-sim');
  const resetBtn = document.getElementById('reset-sim');
  const rateInput = document.getElementById('request-rate');
  const rateValue = document.getElementById('rate-value');
  const serverCountInput = document.getElementById('server-count');
  const serverCountValue = document.getElementById('server-count-value');
  const algoSelect = document.getElementById('algorithm-select');
  const algoDesc = document.getElementById('algorithm-desc');
  
  const descriptions = {
    'round-robin': 'Distributes requests sequentially to each server in order.',
    'least-connections': 'Sends new requests to the server with the fewest active connections.',
    'random': 'Randomly selects a server for each incoming request.'
  };

  // Initialize Simulator
  const simulator = new Simulator();
  simulator.init(parseInt(serverCountInput.value, 10), algoSelect.value);
  simulator.setRequestRate(parseInt(rateInput.value, 10));
  simulator.start();

  // Event Listeners
  toggleBtn.addEventListener('click', () => {
    if (simulator.isRunning) {
      simulator.pause();
      toggleBtn.textContent = 'Resume Simulation';
      toggleBtn.classList.remove('btn-primary');
      toggleBtn.classList.add('btn-secondary');
    } else {
      simulator.start();
      toggleBtn.textContent = 'Pause Simulation';
      toggleBtn.classList.add('btn-primary');
      toggleBtn.classList.remove('btn-secondary');
    }
  });

  resetBtn.addEventListener('click', () => {
    simulator.reset();
  });

  rateInput.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    rateValue.textContent = val;
    simulator.setRequestRate(val);
  });

  serverCountInput.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    serverCountValue.textContent = val;
    simulator.updateServerCount(val);
  });

  algoSelect.addEventListener('change', (e) => {
    const val = e.target.value;
    algoDesc.textContent = descriptions[val];
    simulator.setAlgorithm(val);
  });
});