const eggs = [];
let eggNest;
let eggNestPosition;
let eggAudio;
let eggCrackBuffer;
let nextChickAudioTime = 0;
const chickHatchTime = 0.6;
const chickPanicDuration = 7;

function openEggAudio() {
    if (!window.AudioContext) return;
    eggAudio ??= new window.AudioContext();
    if (eggAudio.state === "suspended") eggAudio.resume().catch(() => {});
}

document.addEventListener("click", openEggAudio, { once: true });

function playEggCrack() {
    openEggAudio();
    if (eggAudio?.state !== "running") return;

    if (!eggCrackBuffer) {
        const samples = Math.ceil(eggAudio.sampleRate * 0.14);
        eggCrackBuffer = eggAudio.createBuffer(1, samples, eggAudio.sampleRate);
        const wave = eggCrackBuffer.getChannelData(0);
        for (let i = 0; i < samples; i++) {
            const time = i / eggAudio.sampleRate;
            const snap = Math.exp(-time * 145);
            const crumble = Math.exp(-Math.abs(time - 0.036) * 195) * 0.35;
            wave[i] = (Math.random() * 2 - 1) * (snap + crumble) * 0.42;
        }
    }

    const crack = eggAudio.createBufferSource();
    const filter = eggAudio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2300;
    filter.Q.value = 0.65;
    crack.buffer = eggCrackBuffer;
    crack.connect(filter).connect(eggAudio.destination);
    crack.start();
}

function squeak(pitch) {
    openEggAudio();
    if (eggAudio?.state !== "running") return;
    const now = eggAudio.currentTime;
    if (now < nextChickAudioTime) return;
    nextChickAudioTime = now + 0.65;

    const delays = [0];
    if (Math.random() < 0.4) delays.push(0.13 + Math.random() * 0.08);

    for (const delay of delays) {
        const start = now + delay;
        const duration = 0.065 + Math.random() * 0.06;
        const frequency = (920 + Math.random() * 580) * pitch;
        const peak = frequency * (1.14 + Math.random() * 0.32);
        const chirp = eggAudio.createOscillator();
        const volume = eggAudio.createGain();
        chirp.frequency.setValueAtTime(frequency, start);
        chirp.frequency.exponentialRampToValueAtTime(peak, start + duration * 0.35);
        chirp.frequency.exponentialRampToValueAtTime(frequency * 0.88, start + duration);
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.exponentialRampToValueAtTime(0.035, start + duration * 0.24);
        volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        chirp.connect(volume).connect(eggAudio.destination);
        chirp.start(start);
        chirp.stop(start + duration);
    }
}

function dropEgg() {
    if (!eggNest) {
        eggNest = document.createElement("div");
        eggNest.className = "egg-nest";
        eggNest.setAttribute("aria-hidden", "true");
        eggNest.innerHTML = '<div class="egg-nest-arrow"></div><div class="egg-nest-bowl"></div>';
        eggNest.hidden = true;
        muffinArea.appendChild(eggNest);
    }
    if (eggNest.hidden) {
        eggNestPosition = 0.18 + Math.random() * 0.64;
        eggNest.style.left = `${eggNestPosition * 100}%`;
        eggNest.hidden = false;
    }
    const element = document.createElement("div");
    element.className = "egg-scene";
    element.setAttribute("aria-hidden", "true");
    element.innerHTML = `
        <div class="egg-actor">
            <div class="egg-parachute"></div>
            <div class="egg-shell"></div>
            <div class="egg-shell-top" hidden></div>
            <div class="egg-chick" hidden>
                <div class="egg-chick-art">
                    <span class="egg-chick-foot"></span><span class="egg-chick-foot"></span>
                    <span class="egg-chick-body"></span><span class="egg-chick-wing"></span>
                    <span class="egg-chick-head"></span><span class="egg-chick-beak"></span>
                </div>
            </div>
            <div class="egg-yolk" hidden><span></span><span></span><span></span></div>
        </div>`;
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.18 + Math.random() * 0.82;
    const size = eggSize();
    const egg = {
        element,
        actor: element.querySelector(".egg-actor"),
        parachute: element.querySelector(".egg-parachute"),
        size,
        x: innerWidth * (0.12 + Math.random() * 0.76),
        y: -size,
        velocityX: Math.cos(angle) * speed * innerWidth,
        velocityY: Math.sin(angle) * speed * innerHeight,
        fallSpeed: innerHeight * (0.29 + Math.random() * 0.24),
        rotation: 0,
        age: 0,
        phase: "drop"
    };
    element.style.setProperty("--egg-size", `${egg.size}px`);
    while (eggs.length >= SETTINGS.maxMuffins) eggs.shift().element.remove();
    eggs.push(egg);
    drawEgg(egg, 0);
    muffinArea.appendChild(element);
}

function eggSize() {
    return Math.max(1, Math.min(64, innerWidth / 5, innerHeight / 5));
}

function reflectEggX(x, margin) {
    if (x < margin) return 2 * margin - x;
    const right = innerWidth - margin;
    return x > right ? 2 * right - x : x;
}

function drawEgg(egg, deltaTime) {
    if (egg.phase === "cracked") {
        egg.age += deltaTime;
        return;
    }

    egg.age += deltaTime;
    const { size, age } = egg;
    const floor = innerHeight - size * 0.58;
    const nestX = innerWidth * eggNestPosition;
    const nestY = innerHeight - eggSize() * 0.92;
    const margin = Math.min(size * 0.34, innerWidth * 0.1);
    egg.x = Math.max(margin, Math.min(innerWidth - margin, egg.x));
    const previousX = egg.x;
    const previousY = egg.y;
    const nextX = previousX + egg.velocityX * deltaTime;
    egg.x = reflectEggX(nextX, margin);
    if (nextX !== egg.x) egg.velocityX *= -1;

    if (egg.phase === "drop") {
        // The parachute slows the launch and pulls the egg toward a steady descent.
        egg.velocityY += (egg.fallSpeed - egg.velocityY) * (1 - Math.exp(-4 * deltaTime));
        egg.y += egg.velocityY * deltaTime;
        egg.rotation = Math.sin(age * 5) * 12;
    } else {
        const progress = Math.min(1, age / 0.65);
        egg.y = floor - size * 6 * progress * (1 - progress);
        egg.rotation += Math.sign(egg.velocityX) * 550 * deltaTime;
    }

    if (previousY < nestY && egg.y >= nestY) {
        const crossing = (nestY - previousY) / (egg.y - previousY);
        const landingX = reflectEggX(previousX + (nextX - previousX) * crossing, margin);
        if (Math.abs(landingX - nestX) <= eggSize() * 0.9) {
            egg.x = landingX;
            egg.y = nestY;
            crackEgg(egg, true);
        }
    }
    if (egg.phase !== "cracked" && egg.y >= floor) {
        egg.y = floor;
        if (egg.phase === "drop") {
            egg.phase = "bounce";
            egg.age = 0;
            egg.velocityX *= 0.8;
            egg.parachute.hidden = true;
        } else if (age >= 0.65) {
            crackEgg(egg, false);
        }
    }

    egg.actor.style.setProperty("--egg-rotation", `${egg.rotation}deg`);
    egg.actor.style.left = `${egg.x}px`;
    egg.actor.style.top = `${egg.y}px`;
}

function crackEgg(egg, hatched) {
    egg.phase = "cracked";
    egg.age = 0;
    egg.rotation = 0;
    egg.parachute.hidden = true;
    egg.actor.classList.add("egg-cracked");
    egg.element.querySelector(".egg-shell-top").hidden = false;
    playEggCrack();
    if (hatched) {
        egg.chick = egg.element.querySelector(".egg-chick");
        egg.chickSize = egg.size * (0.78 + Math.random() * 0.54);
        egg.chickPitch = 2 ** ((Math.random() * 12 - 6) / 12);
        egg.chick.style.fontSize = `${egg.chickSize}px`;
        egg.chick.style.setProperty("--chick-roundness", 0.78 + Math.random() * 0.57);
        egg.chick.hidden = false;
        egg.chickX = egg.x;
        egg.runDirection = egg.x <= innerWidth / 2 ? 1 : -1;
        egg.nextSqueak = 0.95 + Math.random() * 0.9;
        squeak(egg.chickPitch);
    } else {
        egg.element.querySelector(".egg-yolk").hidden = false;
    }
}

function updateChick(egg, deltaTime) {
    const runningTime = Math.max(0, egg.age - chickHatchTime);
    if (runningTime === 0) return false;

    const frameTime = Math.min(deltaTime, runningTime);
    const panicTime = Math.min(frameTime, Math.max(0, chickPanicDuration - runningTime + frameTime));
    if (panicTime > 0) {
        const left = egg.chickSize * 0.7;
        const right = Math.max(left, innerWidth - left);
        const nextX = egg.chickX + egg.runDirection * Math.max(egg.size * 4, innerWidth * 0.62) * panicTime;
        if (nextX <= left || nextX >= right) egg.runDirection = nextX <= left ? 1 : -1;
        egg.chickX = Math.max(left, Math.min(right, nextX));
    }

    const exitTime = frameTime - panicTime;
    if (runningTime >= chickPanicDuration) {
        egg.exitDirection ??= egg.chickX <= innerWidth / 2 ? 1 : -1;
        egg.chickX += egg.exitDirection * exitTime * Math.max(egg.size * 5, innerWidth * 0.46);
    }

    const hop = runningTime < chickPanicDuration ? Math.abs(Math.sin(runningTime * 6)) * 0.18 : 0;
    egg.chick.style.left = `calc(50% + ${egg.chickX - egg.x}px)`;
    egg.chick.style.bottom = `${(0.17 - Math.min(1, runningTime * 4) * 0.34 + hop) * egg.size}px`;
    egg.chick.style.setProperty("--chick-facing", egg.exitDirection ?? egg.runDirection);
    egg.chick.classList.add("egg-chick-running");

    const finished = egg.chickX < -egg.chickSize || egg.chickX > innerWidth + egg.chickSize;
    if (!finished && egg.age >= egg.nextSqueak) {
        squeak(egg.chickPitch);
        egg.nextSqueak = egg.age + 0.95 + Math.random() * 0.9;
    }
    return finished;
}

function updateEggs(deltaTime) {
    let hasAirborneEgg = false;
    for (let i = eggs.length - 1; i >= 0; i--) {
        const egg = eggs[i];
        drawEgg(egg, deltaTime);
        if (egg.phase !== "cracked") {
            hasAirborneEgg = true;
            continue;
        }

        const finished = egg.chick ? updateChick(egg, deltaTime) : egg.age >= 2.4;
        if (finished) {
            egg.element.remove();
            eggs.splice(i, 1);
        }
    }
    if (eggNest) eggNest.hidden = !hasAirborneEgg;
}
