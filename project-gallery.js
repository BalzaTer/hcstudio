document.addEventListener('DOMContentLoaded', function () {
    const extensions = ['jpg', 'jpeg', 'png', 'webp'];
    const maxPhotos = 12;

    document.querySelectorAll('.project-gallery[data-project]').forEach(gallery => {
        initializeProjectGallery(gallery, extensions, maxPhotos);
    });
});

async function initializeProjectGallery(gallery, extensions, maxPhotos) {
    const project = gallery.dataset.project;
    const emptyMessage = gallery.nextElementSibling;
    const images = [];
    const imageUrls = gallery.dataset.images
        ? gallery.dataset.images.trim().split(/\s+/).filter(Boolean)
        : [];

    if (imageUrls.length > 0) {
        const loadedImages = await Promise.all(imageUrls.map(url => loadProjectPhotoUrl(url).catch(error => {
            console.error(`Unable to load project photo: ${url}`, error);
            return null;
        })));
        images.push(...loadedImages.filter(Boolean));
    } else {
        for (let index = 1; index <= maxPhotos; index += 1) {
            const image = await loadProjectPhoto(project, index, extensions);
            if (!image) {
                break;
            }

            images.push(image);
        }
    }

    images.forEach((image, index) => {
        image.alt = `Photo ${index + 1} du projet ${project}`;
        image.className = `gallery-img${index === 0 ? ' active' : ''}`;
        gallery.appendChild(image);
    });

    if (images.length === 0) {
        return;
    }

    if (emptyMessage) {
        emptyMessage.hidden = true;
    }

    const dotsContainer = document.createElement('div');
    dotsContainer.className = 'gallery-dots';
    gallery.appendChild(dotsContainer);

    const dots = images.map((image, index) => {
        const dot = document.createElement('span');
        dot.className = `gallery-dot${index === 0 ? ' active' : ''}`;
        dot.setAttribute('role', 'button');
        dot.setAttribute('tabindex', '0');
        dot.setAttribute('aria-label', `Afficher la photo ${index + 1}`);
        dot.addEventListener('click', () => showImage(index));
        dot.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                showImage(index);
            }
        });
        dotsContainer.appendChild(dot);
        image.addEventListener('click', () => openLightbox(index));
        return dot;
    });

    let activeIndex = 0;
    let interval;

    function showImage(index) {
        activeIndex = index;
        images.forEach((image, imageIndex) => {
            image.classList.toggle('active', imageIndex === index);
        });
        dots.forEach((dot, dotIndex) => {
            dot.classList.toggle('active', dotIndex === index);
        });
    }

    function startSlideshow() {
        if (images.length > 1) {
            interval = window.setInterval(() => {
                showImage((activeIndex + 1) % images.length);
            }, 4000);
        }
    }

    function stopSlideshow() {
        window.clearInterval(interval);
    }

    function openLightbox(index) {
        stopSlideshow();
        getProjectLightbox().open(images, index, startSlideshow);
    }

    startSlideshow();
}

function getProjectLightbox() {
    let element = document.querySelector('.project-lightbox');
    if (element) {
        return element.lightboxControls;
    }

    element = document.createElement('div');
    element.className = 'lightbox project-lightbox';
    element.style.display = 'none';
    element.innerHTML = `
        <button class="lightbox-arrow lightbox-arrow-left" type="button" aria-label="Photo précédente">❮</button>
        <img class="lightbox-img" src="" alt="">
        <button class="lightbox-arrow lightbox-arrow-right" type="button" aria-label="Photo suivante">❯</button>
        <div class="lightbox-zoom-controls" aria-label="Contrôles du zoom">
            <button class="lightbox-zoom-button lightbox-zoom-out" type="button" aria-label="Dézoomer">−</button>
            <span class="lightbox-zoom-level" aria-live="polite">100%</span>
            <button class="lightbox-zoom-button lightbox-zoom-in" type="button" aria-label="Zoomer">+</button>
            <button class="lightbox-zoom-button lightbox-zoom-reset" type="button" aria-label="Réinitialiser le zoom">↺</button>
        </div>
        <button class="close" type="button" aria-label="Fermer">&times;</button>
        <div class="lightbox-dots"></div>
    `;
    document.body.appendChild(element);

    const imageElement = element.querySelector('.lightbox-img');
    imageElement.draggable = false;
    imageElement.addEventListener('dragstart', event => event.preventDefault());
    const dotsContainer = element.querySelector('.lightbox-dots');
    const dots = [];
    let images = [];
    let activeIndex = 0;
    let onClose;
    let zoomLevel = 1;
    let offsetX = 0;
    let offsetY = 0;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const zoomLevelElement = element.querySelector('.lightbox-zoom-level');
    const zoomOutButton = element.querySelector('.lightbox-zoom-out');
    const zoomInButton = element.querySelector('.lightbox-zoom-in');

    function updateZoom() {
        const maxOffsetX = Math.max(0, (imageElement.offsetWidth * zoomLevel - window.innerWidth) / 2);
        const maxOffsetY = Math.max(0, (imageElement.offsetHeight * zoomLevel - window.innerHeight) / 2);
        offsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, offsetX));
        offsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, offsetY));
        imageElement.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${zoomLevel})`;
        imageElement.style.cursor = zoomLevel > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default';
        zoomLevelElement.textContent = `${Math.round(zoomLevel * 100)}%`;
        zoomOutButton.disabled = zoomLevel === 1;
        zoomInButton.disabled = zoomLevel === 4;
    }

    function setZoom(level) {
        zoomLevel = Math.max(1, Math.min(4, level));
        if (zoomLevel === 1) {
            offsetX = 0;
            offsetY = 0;
        }
        updateZoom();
    }

    function resetZoom() {
        setZoom(1);
    }

    function showImage(index) {
        activeIndex = (index + images.length) % images.length;
        resetZoom();
        imageElement.src = images[activeIndex].src;
        imageElement.alt = images[activeIndex].alt;
        dots.forEach((dot, dotIndex) => {
            dot.classList.toggle('active', dotIndex === activeIndex);
        });
    }

    function close() {
        element.style.display = 'none';
        if (onClose) {
            onClose();
        }
    }

    element.querySelector('.lightbox-arrow-left').addEventListener('click', () => showImage(activeIndex - 1));
    element.querySelector('.lightbox-arrow-right').addEventListener('click', () => showImage(activeIndex + 1));
    zoomOutButton.addEventListener('click', () => setZoom(zoomLevel - 0.5));
    zoomInButton.addEventListener('click', () => setZoom(zoomLevel + 0.5));
    element.querySelector('.lightbox-zoom-reset').addEventListener('click', resetZoom);
    imageElement.addEventListener('wheel', event => {
        event.preventDefault();
        setZoom(zoomLevel + (event.deltaY < 0 ? 0.25 : -0.25));
    }, { passive: false });
    imageElement.addEventListener('pointerdown', event => {
        if (zoomLevel === 1 || event.button !== 0) {
            return;
        }
        event.preventDefault();
        isDragging = true;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        imageElement.setPointerCapture(event.pointerId);
        updateZoom();
    });
    imageElement.addEventListener('pointermove', event => {
        if (!isDragging) {
            return;
        }
        offsetX += event.clientX - lastPointerX;
        offsetY += event.clientY - lastPointerY;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        updateZoom();
    });
    imageElement.addEventListener('pointerup', event => {
        isDragging = false;
        updateZoom();
        if (imageElement.hasPointerCapture(event.pointerId)) {
            imageElement.releasePointerCapture(event.pointerId);
        }
    });
    imageElement.addEventListener('pointercancel', () => {
        isDragging = false;
        updateZoom();
    });
    element.querySelector('.close').addEventListener('click', close);
    element.addEventListener('click', event => {
        if (event.target === element) {
            close();
        }
    });
    document.addEventListener('keydown', event => {
        if (element.style.display === 'none') {
            return;
        }

        if (event.key === 'Escape') {
            close();
        } else if (event.key === 'ArrowLeft') {
            showImage(activeIndex - 1);
        } else if (event.key === 'ArrowRight') {
            showImage(activeIndex + 1);
        } else if (event.key === '+' || event.key === '=') {
            setZoom(zoomLevel + 0.5);
        } else if (event.key === '-') {
            setZoom(zoomLevel - 0.5);
        } else if (event.key === '0') {
            resetZoom();
        }
    });

    element.lightboxControls = {
        open(galleryImages, index, closeCallback) {
            images = galleryImages;
            onClose = closeCallback;
            dotsContainer.replaceChildren();
            dots.length = 0;
            images.forEach((_, dotIndex) => {
                const dot = document.createElement('span');
                dot.className = `lightbox-dot${dotIndex === index ? ' active' : ''}`;
                dot.addEventListener('click', () => showImage(dotIndex));
                dotsContainer.appendChild(dot);
                dots.push(dot);
            });
            showImage(index);
            element.style.display = 'flex';
        }
    };

    return element.lightboxControls;
}

function loadProjectPhoto(project, index, extensions) {
    return new Promise(resolve => {
        let extensionIndex = 0;
        const image = new Image();

        function tryNextExtension() {
            if (extensionIndex >= extensions.length) {
                resolve(null);
                return;
            }

            image.src = `img/projects/${project}/photo-${index}.${extensions[extensionIndex]}`;
            extensionIndex += 1;
        }

        image.onload = () => resolve(image);
        image.onerror = tryNextExtension;
        tryNextExtension();
    });
}

function loadProjectPhotoUrl(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Unable to load image: ${url}`));
        image.src = url;
    });
}
