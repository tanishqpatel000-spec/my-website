(() => {
  const canvas = document.getElementById("energy-scene");
  const wrap = document.getElementById("scene-wrap");
  const ctx = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let rotationX = -0.18;
  let rotationY = 0.5;
  let targetX = rotationX;
  let targetY = rotationY;
  let dragging = false;
  let lastPointer = { x: 0, y: 0 };
  let time = 0;

  const particles = [];
  const orbiters = [];
  const particleCount = window.innerWidth < 640 ? 420 : 780;

  const randomSpherePoint = () => {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const radius = 128 + (Math.random() - 0.5) * 11;

    return {
      x: radius * Math.sin(phi) * Math.cos(theta),
      y: radius * Math.cos(phi),
      z: radius * Math.sin(phi) * Math.sin(theta),
      size: Math.random() * 1.25 + 0.35,
      phase: Math.random() * Math.PI * 2,
      energy: Math.random()
    };
  };

  for (let i = 0; i < particleCount; i += 1) {
    particles.push(randomSpherePoint());
  }

  for (let i = 0; i < 5; i += 1) {
    orbiters.push({
      radius: 174 + i * 13,
      tilt: -0.8 + i * 0.36,
      speed: 0.0017 + i * 0.00026,
      offset: i * 1.31,
      size: i === 2 ? 5 : 2.8
    });
  }

  const resize = () => {
    const rect = wrap.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * pixelRatio);
    canvas.height = Math.floor(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  };

  const rotatePoint = (point, rx, ry) => {
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = point.x * cosY - point.z * sinY;
    const z1 = point.x * sinY + point.z * cosY;

    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    return {
      x: x1,
      y: point.y * cosX - z1 * sinX,
      z: point.y * sinX + z1 * cosX
    };
  };

  const project = (point) => {
    const focal = 440;
    const scale = focal / (focal + point.z);
    return {
      x: width * 0.5 + point.x * scale,
      y: height * 0.5 + point.y * scale,
      scale,
      z: point.z
    };
  };

  const drawOrbit = (radius, tilt, alpha) => {
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate(tilt * 0.18);
    ctx.scale(1, 0.34 + Math.abs(Math.sin(tilt)) * 0.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(23, 23, 19, ${alpha})`;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    rotationX += (targetX - rotationX) * 0.055;
    rotationY += (targetY - rotationY) * 0.055;
    if (!dragging && !reducedMotion) targetY += 0.00135;
    time += reducedMotion ? 0 : 1;

    const centerGlow = ctx.createRadialGradient(
      width * 0.5, height * 0.5, 5,
      width * 0.5, height * 0.5, Math.min(width, height) * 0.36
    );
    centerGlow.addColorStop(0, "rgba(217, 246, 75, 0.28)");
    centerGlow.addColorStop(0.34, "rgba(239, 181, 47, 0.14)");
    centerGlow.addColorStop(1, "rgba(241, 239, 231, 0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, width, height);

    orbiters.forEach((orbiter) => drawOrbit(orbiter.radius, orbiter.tilt, 0.13));

    const projected = particles.map((particle) => {
      const pulse = 1 + Math.sin(time * 0.012 + particle.phase) * 0.018;
      const rotated = rotatePoint({
        x: particle.x * pulse,
        y: particle.y * pulse,
        z: particle.z * pulse
      }, rotationX, rotationY);
      return { ...particle, ...project(rotated) };
    }).sort((a, b) => b.z - a.z);

    projected.forEach((particle) => {
      const depth = Math.max(0.12, 1 - (particle.z + 140) / 300);
      const alpha = 0.15 + depth * 0.75;
      const radius = particle.size * particle.scale * (0.7 + depth);

      if (particle.energy > 0.94) {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, radius * 4.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(217, 246, 75, ${alpha * 0.16})`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = particle.energy > 0.82
        ? `rgba(196, 221, 49, ${alpha})`
        : `rgba(23, 23, 19, ${alpha})`;
      ctx.fill();
    });

    orbiters.forEach((orbiter, index) => {
      const angle = time * orbiter.speed + orbiter.offset;
      const raw = {
        x: Math.cos(angle) * orbiter.radius,
        y: Math.sin(angle) * orbiter.radius * Math.sin(orbiter.tilt),
        z: Math.sin(angle) * orbiter.radius * Math.cos(orbiter.tilt)
      };
      const point = project(rotatePoint(raw, rotationX, rotationY));

      ctx.beginPath();
      ctx.arc(point.x, point.y, orbiter.size * point.scale, 0, Math.PI * 2);
      ctx.fillStyle = index === 2 ? "#171713" : "#8ca52d";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(point.x, point.y, orbiter.size * point.scale * 3.8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(23, 23, 19, ${index === 2 ? 0.22 : 0.1})`;
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#171713";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5, 18 + Math.sin(time * 0.03) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(23, 23, 19, 0.24)";
    ctx.stroke();

    requestAnimationFrame(draw);
  };

  const pointerDown = (event) => {
    dragging = true;
    lastPointer = { x: event.clientX, y: event.clientY };
    wrap.setPointerCapture?.(event.pointerId);
  };

  const pointerMove = (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastPointer.x;
    const dy = event.clientY - lastPointer.y;
    targetY += dx * 0.006;
    targetX += dy * 0.006;
    targetX = Math.max(-1.1, Math.min(1.1, targetX));
    lastPointer = { x: event.clientX, y: event.clientY };
  };

  const pointerUp = () => {
    dragging = false;
  };

  wrap.addEventListener("pointerdown", pointerDown);
  wrap.addEventListener("pointermove", pointerMove);
  wrap.addEventListener("pointerup", pointerUp);
  wrap.addEventListener("pointercancel", pointerUp);
  window.addEventListener("resize", resize);

  document.querySelectorAll(".node-label").forEach((button, index) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      targetY = index * 2.05 + 0.45;
      targetX = -0.28 + index * 0.22;
      button.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }],
        { duration: 420, easing: "ease-out" }
      );
    });
  });

  const output = document.getElementById("output-value");
  setInterval(() => {
    const next = 84.6 + Math.sin(Date.now() * 0.0014) * 1.8 + Math.random() * 0.4;
    output.textContent = next.toFixed(1);
  }, 850);

  const cursor = document.querySelector(".cursor-orbit");
  window.addEventListener("pointermove", (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
    cursor.style.opacity = "1";
  });

  document.querySelectorAll("a, button, .scene-wrap").forEach((element) => {
    element.addEventListener("mouseenter", () => {
      cursor.style.width = "52px";
      cursor.style.height = "52px";
    });
    element.addEventListener("mouseleave", () => {
      cursor.style.width = "34px";
      cursor.style.height = "34px";
    });
  });

  const menuButton = document.querySelector(".menu-toggle");
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!expanded));
    document.body.classList.toggle("menu-open", !expanded);
  });

  document.querySelectorAll(".desktop-nav a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
    });
  });

  resize();
  draw();
})();
