document.addEventListener('DOMContentLoaded', () => {

    // 1. Header Scroll Effect
    const header = document.getElementById('header');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    // 2. Mobile Menu Toggle
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const mobileNav = document.querySelector('.mobile-nav');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav-links a');

    mobileMenuBtn.addEventListener('click', () => {
        mobileNav.classList.toggle('open');
        
        // Change icon
        const icon = mobileMenuBtn.querySelector('i');
        if (mobileNav.classList.contains('open')) {
            icon.classList.replace('ph-list', 'ph-x');
        } else {
            icon.classList.replace('ph-x', 'ph-list');
        }
    });

    // Close mobile menu when a link is clicked
    mobileNavLinks.forEach(link => {
        link.addEventListener('click', () => {
            mobileNav.classList.remove('open');
            mobileMenuBtn.querySelector('i').classList.replace('ph-x', 'ph-list');
        });
    });

    // 3. Audio Player Logic
    const playPauseBtn = document.getElementById('play-pause-btn');
    const audioStream = document.getElementById('radio-stream');
    const volumeSlider = document.getElementById('volume-slider');
    const volumeIcon = document.getElementById('volume-icon');
    const nowPlayingAnim = document.querySelector('.now-playing-anim');
    const playIcon = playPauseBtn.querySelector('i');

    let isPlaying = false;
    let audioContext;
    let analyser;
    let gainNode;
    let bassFilter, midFilter, trebleFilter;
    let source;
    let animationId;
    let isVisualizerServiceable = true;
    const bars = document.querySelectorAll('.now-playing-anim .bar');

    const initVisualizer = () => {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            gainNode = audioContext.createGain();
            
            // Equalizer Filters
            bassFilter = audioContext.createBiquadFilter();
            bassFilter.type = "lowshelf";
            bassFilter.frequency.value = 200;
            bassFilter.gain.value = document.getElementById('eq-bass').value;

            midFilter = audioContext.createBiquadFilter();
            midFilter.type = "peaking";
            midFilter.frequency.value = 1000;
            midFilter.Q.value = 1;
            midFilter.gain.value = document.getElementById('eq-mids').value;

            trebleFilter = audioContext.createBiquadFilter();
            trebleFilter.type = "highshelf";
            trebleFilter.frequency.value = 3000;
            trebleFilter.gain.value = document.getElementById('eq-treble').value;

            source = audioContext.createMediaElementSource(audioStream);
            
            // Graph: source -> analyser -> bass -> mid -> treble -> gain -> destination
            source.connect(analyser);
            analyser.connect(bassFilter);
            bassFilter.connect(midFilter);
            midFilter.connect(trebleFilter);
            trebleFilter.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            analyser.fftSize = 64;
            gainNode.gain.value = volumeSlider.value;
        }
    };

    const animateVisualizer = () => {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        let silentFrames = 0;
        const update = () => {
            if (!isPlaying) return;
            
            analyser.getByteFrequencyData(dataArray);
            
            const sum = dataArray.reduce((a, b) => a + b, 0);
            if (sum === 0) {
                silentFrames++;
            } else {
                silentFrames = 0;
            }

            // Only fallback if silent for more than 60 frames (approx 1 sec)
            if (silentFrames > 60 && isVisualizerServiceable) {
                nowPlayingAnim.classList.remove('active');
                isVisualizerServiceable = false;
                console.log("CORS block or silence detected, falling back to CSS");
            } else if (sum > 0 && !isVisualizerServiceable) {
                nowPlayingAnim.classList.add('active');
                isVisualizerServiceable = true;
            }

            if (isVisualizerServiceable) {
                bars.forEach((bar, i) => {
                    const index = Math.floor((i / bars.length) * bufferLength);
                    const value = dataArray[index];
                    const height = (value / 255) * 30 + 4;
                    bar.style.height = `${height}px`;
                });
            }
            
            animationId = requestAnimationFrame(update);
        };
        update();
    };

    // Simulate play/pause
    playPauseBtn.addEventListener('click', () => {
        if (isPlaying) {
            // Pause
            audioStream.pause();
            playIcon.classList.replace('ph-pause', 'ph-play');
            nowPlayingAnim.classList.remove('active'); // Re-enable CSS animation
            isPlaying = false;
            cancelAnimationFrame(animationId);
            // Reset inline styles so CSS animation takes over cleanly
            bars.forEach(bar => {
                bar.style.height = '';
            });
        } else {
            // Play
            initVisualizer();
            if (audioContext.state === 'suspended') audioContext.resume();

            audioStream.play().then(() => {
                console.log("Reproduciendo con visualizador");
            }).catch(e => {
                console.log("Error al reproducir. Intentando modo compatible.", e);
                audioStream.removeAttribute('crossorigin');
                audioStream.load();
                audioStream.play();
                // Fallback UI
                cancelAnimationFrame(animationId);
                nowPlayingAnim.classList.remove('active');
                bars.forEach(bar => bar.style.height = '');
            });
            
            playIcon.classList.replace('ph-play', 'ph-pause');
            nowPlayingAnim.classList.add('active'); // Disable CSS animation for JS
            isPlaying = true;
            isVisualizerServiceable = true;
            animateVisualizer();
        }
    });

    // Handle Volume
    volumeSlider.addEventListener('input', (e) => {
        const value = e.target.value;
        
        // Mobile compatibility: also use GainNode if available
        if (gainNode) {
            gainNode.gain.value = value;
        }
        audioStream.volume = value;

        // Update icon based on volume level
        if (value == 0) {
            volumeIcon.className = 'ph ph-speaker-x';
        } else if (value < 0.5) {
            volumeIcon.className = 'ph ph-speaker-low';
        } else {
            volumeIcon.className = 'ph ph-speaker-high';
        }
    });

    // EQ UI Logic
    const eqToggleBtn = document.getElementById('eq-toggle-btn');
    const eqDrawer = document.getElementById('eq-drawer');
    const bassSlider = document.getElementById('eq-bass');
    const midsSlider = document.getElementById('eq-mids');
    const trebleSlider = document.getElementById('eq-treble');
    const valBass = document.getElementById('val-bass');
    const valMids = document.getElementById('val-mids');
    const valTreble = document.getElementById('val-treble');

    if (eqToggleBtn) {
        eqToggleBtn.addEventListener('click', (e) => {
            eqDrawer.classList.toggle('show');
            eqToggleBtn.classList.toggle('active');
        });
    }

    // EQ Sliders listeners
    const updateEQ = () => {
        if (bassFilter) bassFilter.gain.value = bassSlider.value;
        if (midFilter) midFilter.gain.value = midsSlider.value;
        if (trebleFilter) trebleFilter.gain.value = trebleSlider.value;
        
        valBass.textContent = bassSlider.value + 'dB';
        valMids.textContent = midsSlider.value + 'dB';
        valTreble.textContent = trebleSlider.value + 'dB';
    };

    [bassSlider, midsSlider, trebleSlider].forEach(slider => {
        if (slider) slider.addEventListener('input', updateEQ);
    });

    // 4. Scroll Reveal Animations
    const revealElements = document.querySelectorAll('.reveal');

    const revealOnScroll = () => {
        const windowHeight = window.innerHeight;
        const elementVisible = 100;

        revealElements.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            
            if (elementTop < windowHeight - elementVisible) {
                element.classList.add('active');
            }
        });
    };

    window.addEventListener('scroll', revealOnScroll);
    // Trigger once on load
    revealOnScroll();



    // 5. Supabase & Admin Panel Logic
    const adminTrigger = document.getElementById('admin-trigger');
    const adminModal = document.getElementById('admin-modal');
    const closeModal = document.getElementById('close-modal');
    const loginBtn = document.getElementById('login-btn');
    const emailInput = document.getElementById('admin-email-input');
    const passInput = document.getElementById('admin-pass-input');
    const adminToolbar = document.getElementById('admin-toolbar');
    const saveBtn = document.getElementById('save-changes');
    const logoutBtn = document.getElementById('logout-btn');

    const adminEmail = document.body.dataset.adminEmail;
    const adminPass = document.body.dataset.adminPass;

    // Supabase Configuration
    const supabaseUrl = document.body.dataset.supabaseUrl;
    const supabaseKey = document.body.dataset.supabaseKey;
    let supabase = null;

    if (supabaseUrl && supabaseUrl !== 'YOUR_SUPABASE_URL') {
        supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
    }

    // Helper to assign stable IDs and prepare elements
    const initEditableElements = () => {
        // Headers and paragraphs
        document.querySelectorAll('h1, h2, h3, p, .time-badge, .host span, .method span').forEach((el, index) => {
            if (!el.id) el.id = 'editable-text-' + index;
            el.setAttribute('data-is-editable', 'true');
        });

        // Images
        document.querySelectorAll('img').forEach((img, index) => {
            if (!img.id) img.id = 'editable-img-' + index;
            img.setAttribute('data-is-editable-img', 'true');
        });
    };

    // Load saved changes on startup
    const loadChanges = async () => {
        // 1. Try loading from Supabase first
        if (supabase) {
            const { data, error } = await supabase
                .from('site_content')
                .select('*');

            if (data && data.length > 0) {
                data.forEach(item => {
                    const el = document.getElementById(item.element_id);
                    if (el) {
                        if (el.tagName === 'IMG') {
                            el.src = item.content;
                        } else {
                            el.innerHTML = item.content;
                        }
                    }
                });
                return; // Loaded from cloud, skip local
            }
        }

        // 2. Fallback to LocalStorage (for migration or if DB is empty)
        const savedData = localStorage.getItem('radio_site_data');
        if (savedData) {
            const data = JSON.parse(savedData);
            Object.keys(data).forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    if (el.tagName === 'IMG') {
                        let path = data[id];
                        // Migration: Fix old paths for logo.png
                        if (path.includes('logo.png') && !path.includes('assets/img/')) {
                            path = 'assets/img/logo.png';
                        }
                        el.src = path;
                    } else {
                        el.innerHTML = data[id];
                    }
                }
            });
        }
    };

    // Initialize
    initEditableElements();
    loadChanges();

    // Show/Hide Modal
    if (adminTrigger) {
        adminTrigger.addEventListener('click', () => {
            adminModal.style.display = 'flex';
        });
    }

    if (closeModal) {
        closeModal.addEventListener('click', () => {
            adminModal.style.display = 'none';
            emailInput.value = '';
            passInput.value = '';
        });
    }

    // Login logic
    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            if (emailInput.value === adminEmail && passInput.value === adminPass) {
                adminModal.style.display = 'none';
                enableAdminMode();
                sessionStorage.setItem('admin_session', 'active');
            } else {
                alert('Credenciales incorrectas');
            }
        });
    }

    const enableAdminMode = () => {
        adminToolbar.style.display = 'flex';
        document.body.classList.add('admin-active');
        
        // Make text elements editable
        document.querySelectorAll('[data-is-editable="true"]').forEach(el => {
            el.contentEditable = 'true';
        });

        // Setup image editing via delegation for better reliability
        document.body.addEventListener('click', (e) => {
            if (!document.body.classList.contains('admin-active')) return;
            
            const overlay = e.target.closest('.admin-img-overlay');
            if (overlay) {
                const img = overlay.querySelector('img');
                if (img && img.dataset.isEditableImg === 'true') {
                    const newSrc = prompt('Introduce la URL de la nueva imagen:', img.src);
                    if (newSrc) {
                        img.src = newSrc;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                }
            }
        });

        // Ensure all parents have the overlay class
        document.querySelectorAll('[data-is-editable-img="true"]').forEach(img => {
            const parent = img.parentElement;
            if (parent) parent.classList.add('admin-img-overlay');
        });
    };

    // Check for existing session on page load
    if (sessionStorage.getItem('admin_session') === 'active') {
        enableAdminMode();
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const updates = [];
            
            // Collect text data
            document.querySelectorAll('[data-is-editable="true"]').forEach(el => {
                updates.push({ element_id: el.id, content: el.innerHTML });
            });
            // Collect image data
            document.querySelectorAll('[data-is-editable-img="true"]').forEach(img => {
                updates.push({ element_id: img.id, content: img.src });
            });
            
            // 1. Save to Supabase (Cloud)
            if (supabase) {
                const { error } = await supabase
                    .from('site_content')
                    .upsert(updates, { onConflict: 'element_id' });

                if (error) {
                    console.error('Error saving to cloud:', error);
                    alert('Error al guardar en la nube. Se guardará localmente.');
                } else {
                    alert('¡Cambios guardados globalmente para todos los oyentes! 🚀');
                }
            }

            // 2. Local fallback
            const siteData = {};
            updates.forEach(item => siteData[item.element_id] = item.content);
            localStorage.setItem('radio_site_data', JSON.stringify(siteData));
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('admin_session');
            location.reload();
        });
    }

});
