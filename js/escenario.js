/**
 * Escenario de la parcela: un campo agavero de los Altos/Valles de Jalisco hecho con figuras geométricas.
 *   - Cielo con degradado y bruma en el horizonte (se oscurece con poca radiación).
 *   - Sierra al fondo en dos planos (el lejano se pierde en la bruma).
 *   - Campo de agaves azules en hileras alrededor de la parcela experimental.
 *   - Árboles de la región: mezquite / huizache (copa plana y extendida) y parota (copa redonda).
 *   - Cerca de madera con alambre alrededor de la parcela, camino de terracería y una pequeña fábrica de tequila.
 *
 * Todo es decorativo: no participa en el raycasting ni en la simulación. Se usa una semilla fija para que el
 * paisaje sea siempre el mismo.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CIELO = {
    cenitDia: new THREE.Color(0x8fb4d2),
    horizonteDia: new THREE.Color(0xe7e5dc),
    cenitNoche: new THREE.Color(0x0c1524),
    horizonteNoche: new THREE.Color(0x2b3340)
};

// Parcela experimental (las 6 plantas están en x ∈ [-8.5, 8.5], z = ±4.8) y su cerca
const PARCELA = { ancho: 27, fondo: 20 };
const CERCA = { x: 15, z: 12, puerta: 2.2 };
const FABRICA = { x: -105, z: -180, rot: 0.42 };
// Escala del ambiente respecto a las plantas de la parcela: un agave adulto mide ~4 unidades (~1.8 m),
// así que árboles (6-9 m), fábrica y piedras se agrandan para que las piñas no se vean gigantes.
const ESCALA = 2.3;

/** Generador pseudoaleatorio con semilla (mulberry32): mismo paisaje en cada carga. */
function aleatorio(semilla) {
    return () => {
        semilla |= 0; semilla = (semilla + 0x6D2B79F5) | 0;
        let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const mate = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

/** Distancia de un punto al segmento AB (para dejar libre el camino). */
function distanciaASegmento(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function crearEscenarioCampo(scene) {
    const rnd = aleatorio(20260611);

    /* ---------------- Cielo y bruma ---------------- */
    const uniformes = { cenit: { value: CIELO.cenitDia.clone() }, horizonte: { value: CIELO.horizonteDia.clone() } };
    const cielo = new THREE.Mesh(
        new THREE.SphereGeometry(650, 32, 16),
        new THREE.ShaderMaterial({
            uniforms: uniformes,
            side: THREE.BackSide,
            depthWrite: false,
            vertexShader: `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform vec3 cenit;
                uniform vec3 horizonte;
                varying vec3 vDir;
                void main() {
                    float h = clamp(vDir.y, 0.0, 1.0);
                    gl_FragColor = vec4(mix(horizonte, cenit, pow(h, 0.5)), 1.0);
                    #include <colorspace_fragment>
                }`
        })
    );
    cielo.renderOrder = -1;
    scene.add(cielo);
    scene.background = null;
    scene.fog = new THREE.Fog(CIELO.horizonteDia.clone(), 80, 560);

    /* ---------------- Terreno ---------------- */
    const geoTerreno = new THREE.PlaneGeometry(1200, 1200, 160, 160);
    const p = geoTerreno.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
        const d = Math.hypot(p[i], p[i + 1]);
        if (d > 45) p[i + 2] = Math.sin(p[i] / 23) * Math.cos(p[i + 1] / 19) * 1.6 * Math.min(1, (d - 45) / 60);
    }
    geoTerreno.computeVertexNormals();
    const terreno = new THREE.Mesh(geoTerreno, new THREE.MeshLambertMaterial({ color: 0x9a875c }));
    terreno.rotation.x = -Math.PI / 2;
    terreno.receiveShadow = true;
    scene.add(terreno);

    // Suelo labrado de la parcela: su color cambia con la humedad (lo controla main.js)
    const materialParcela = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.95 });
    const parcela = new THREE.Mesh(new THREE.PlaneGeometry(PARCELA.ancho, PARCELA.fondo), materialParcela);
    parcela.rotation.x = -Math.PI / 2;
    parcela.position.y = 0.03;
    parcela.receiveShadow = true;
    scene.add(parcela);

    // Camino de terracería de la puerta trasera de la cerca a la fábrica
    // Termina frente al portón de la fábrica (portón local (-2, 7) escalado y girado)
    const camino = { ax: 0, az: -CERCA.z, bx: FABRICA.x + 2.4, bz: FABRICA.z + 16.6 };
    const largo = Math.hypot(camino.bx - camino.ax, camino.bz - camino.az);
    const tira = new THREE.Mesh(new THREE.PlaneGeometry(4.2, largo), new THREE.MeshLambertMaterial({ color: 0xb8a37a }));
    tira.rotation.x = -Math.PI / 2;
    tira.rotation.z = Math.atan2(camino.bx - camino.ax, camino.bz - camino.az);
    tira.position.set((camino.ax + camino.bx) / 2, 0.04, (camino.az + camino.bz) / 2);
    tira.receiveShadow = true;
    scene.add(tira);

    /* ---------------- Sierra al fondo ---------------- */
    const capas = [
        { radio: [260, 300], alto: [24, 46], ancho: [80, 125], color: 0x66735f, n: 15 },
        { radio: [390, 450], alto: [50, 88], ancho: [130, 190], color: 0x8e9cab, n: 12 }
    ];
    capas.forEach((c, idx) => {
        const piezas = [];
        for (let i = 0; i < c.n; i++) {
            const ang = (i / c.n) * Math.PI * 2 + rnd() * 0.35;
            const r = c.radio[0] + rnd() * (c.radio[1] - c.radio[0]);
            // Cada cerro son 2-3 conos facetados que forman una cresta
            const picos = 2 + Math.floor(rnd() * 2);
            for (let k = 0; k < picos; k++) {
                const h = c.alto[0] + rnd() * (c.alto[1] - c.alto[0]) * (k === 0 ? 1 : 0.7);
                const w = c.ancho[0] + rnd() * (c.ancho[1] - c.ancho[0]);
                const cono = new THREE.ConeGeometry(w, h, 6 + Math.floor(rnd() * 3), 1);
                cono.rotateY(rnd() * Math.PI);
                cono.scale(1, 1, 0.55 + rnd() * 0.3);
                const desvio = (k - picos / 2) * w * 0.7;
                cono.rotateY(-ang);
                cono.translate(Math.cos(ang) * r - Math.sin(ang) * desvio, h / 2 - 2, Math.sin(ang) * r + Math.cos(ang) * desvio);
                piezas.push(cono.toNonIndexed());
            }
        }
        const sierra = new THREE.Mesh(mergeGeometries(piezas), mate(c.color));
        sierra.renderOrder = idx;
        scene.add(sierra);
    });

    /* ---------------- Campo de agave azul (hileras) ---------------- */
    const pencas = [];
    for (let i = 0; i < 10; i++) {
        const g = new THREE.ConeGeometry(0.11, 1.7, 4);
        g.translate(0, 0.85, 0);
        g.rotateZ(0.45 + (i % 3) * 0.22);
        g.rotateY((i / 10) * Math.PI * 2);
        pencas.push(g);
    }
    const centro = new THREE.ConeGeometry(0.09, 1.4, 4);
    centro.translate(0, 0.7, 0);
    pencas.push(centro);
    const geoAgave = mergeGeometries(pencas);

    const posiciones = [];
    for (let z = -215; z <= 30; z += 3.3) {
        for (let x = -120; x <= 120; x += 2.7) {
            const dentroCerca = Math.abs(x) < CERCA.x + 5 && z > -CERCA.z - 5;
            const frente = z > CERCA.z + 2 && Math.abs(x) < 34;            // espacio libre frente a la cámara
            const fabrica = Math.hypot(x - FABRICA.x, z - FABRICA.z) < 22 * ESCALA;
            const enCamino = distanciaASegmento(x, z, camino.ax, camino.az, camino.bx, camino.bz) < 3.5;
            if (dentroCerca || frente || fabrica || enCamino) continue;
            posiciones.push([x + (rnd() - 0.5) * 0.7, z + (rnd() - 0.5) * 0.5]);
        }
    }
    const campo = new THREE.InstancedMesh(geoAgave, mate(0xffffff), posiciones.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const eje = new THREE.Vector3(0, 1, 0);
    const tonos = [0x5b8a90, 0x66959a, 0x527f86, 0x6f9c98];
    const col = new THREE.Color();
    posiciones.forEach(([x, z], i) => {
        const e = 0.75 + rnd() * 0.5;
        m.compose(v.set(x, 0, z), q.setFromAxisAngle(eje, rnd() * Math.PI * 2), s.set(e, e * (0.85 + rnd() * 0.3), e));
        campo.setMatrixAt(i, m);
        campo.setColorAt(i, col.setHex(tonos[Math.floor(rnd() * tonos.length)]));
    });
    scene.add(campo);

    /* ---------------- Árboles de Jalisco ---------------- */
    const madera = mate(0x5a4535);
    const verdes = [mate(0x56703a), mate(0x627d40), mate(0x4b6534), mate(0x6f8746)];

    function arbol(x, z, tipo, escala) {
        const g = new THREE.Group();
        const alto = tipo === 'parota' ? 3.6 : 2.6;
        const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, alto, 6), madera);
        tronco.position.y = alto / 2;
        tronco.rotation.z = (rnd() - 0.5) * 0.25;
        tronco.castShadow = true;
        g.add(tronco);
        // Ramas abiertas en "V" (mezquite/huizache) o cortas (parota)
        for (let k = 0; k < 3; k++) {
            const rama = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.2, 5), madera);
            const a = (k / 3) * Math.PI * 2 + rnd();
            rama.position.set(Math.cos(a) * 0.45, alto + 0.6, Math.sin(a) * 0.45);
            rama.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
            g.add(rama);
        }
        const nCopas = tipo === 'parota' ? 5 : 6;
        for (let k = 0; k < nCopas; k++) {
            const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), verdes[Math.floor(rnd() * verdes.length)]);
            const a = (k / nCopas) * Math.PI * 2 + rnd() * 0.6;
            const d = k === 0 ? 0 : (tipo === 'parota' ? 1.2 : 1.8) + rnd() * 0.6;
            if (tipo === 'parota') copa.scale.set(2 + rnd() * 0.6, 1.5 + rnd() * 0.4, 2 + rnd() * 0.6);
            else copa.scale.set(1.9 + rnd() * 0.7, 0.75 + rnd() * 0.25, 1.9 + rnd() * 0.7);   // copa plana y extendida
            copa.position.set(Math.cos(a) * d, alto + (tipo === 'parota' ? 1.8 : 1.3) + rnd() * 0.5, Math.sin(a) * d);
            copa.rotation.y = rnd() * Math.PI;
            copa.castShadow = true;
            g.add(copa);
        }
        g.position.set(x, 0, z);
        g.rotation.y = rnd() * Math.PI * 2;
        g.scale.setScalar(escala * ESCALA);
        scene.add(g);
    }
    // Algunos árboles cerca (frente y costados), otros dispersos en el campo como en los potreros de Tequila
    [[-26, 18, 'parota', 1.25], [24, 22, 'mezquite', 1.1], [-38, 4, 'mezquite', 1.2], [36, -6, 'parota', 1.15],
     [-21, 34, 'mezquite', 0.95], [44, 30, 'mezquite', 1.0], [-55, 26, 'parota', 1.3], [58, 12, 'parota', 1.2],
     [-24, -30, 'mezquite', 1.05], [30, -42, 'parota', 1.25], [-70, -40, 'mezquite', 1.1], [62, -70, 'parota', 1.35],
     [-28, -82, 'parota', 1.2], [8, -96, 'mezquite', 1.1], [85, -20, 'mezquite', 1.15], [-92, -10, 'parota', 1.3],
     [-58, -60, 'mezquite', 1.0], [-30, -58, 'parota', 1.1]]
        .forEach(([x, z, t, e]) => arbol(x * 1.5, z * 1.5, t, e));   // más separados: ahora son más grandes

    // Piedras sueltas al frente
    const piedra = mate(0x8b8578);
    for (let i = 0; i < 14; i++) {
        const r = (0.3 + rnd() * 0.7) * 1.8;
        const roca = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), piedra);
        const x = (rnd() - 0.5) * 90, z = 16 + rnd() * 40;
        if (Math.abs(x) < 18 && z < 30) continue;
        roca.position.set(x, r * 0.35, z);
        roca.rotation.set(rnd(), rnd(), rnd());
        roca.castShadow = true;
        scene.add(roca);
    }

    /* ---------------- Cerca de la parcela ---------------- */
    const postes = [];
    const alambres = [];
    const lados = [
        [[-CERCA.x, -CERCA.z], [CERCA.x, -CERCA.z]], [[CERCA.x, -CERCA.z], [CERCA.x, CERCA.z]],
        [[CERCA.x, CERCA.z], [-CERCA.x, CERCA.z]], [[-CERCA.x, CERCA.z], [-CERCA.x, -CERCA.z]]
    ];
    lados.forEach(([[ax, az], [bx, bz]], lado) => {
        const largoLado = Math.hypot(bx - ax, bz - az);
        const n = Math.round(largoLado / 2.5);
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
            // Puertas al frente (lado 2) y atrás (lado 0, hacia el camino)
            if ((lado === 0 || lado === 2) && Math.abs(x) < CERCA.puerta && i !== 0 && i !== n) continue;
            const poste = new THREE.CylinderGeometry(0.1, 0.14, 2.1, 5);
            poste.rotateZ((rnd() - 0.5) * 0.06);
            poste.translate(x, 1.05, z);
            postes.push(poste.toNonIndexed());
        }
        // Tres hilos de alambre por lado, interrumpidos en la puerta
        const tramos = (lado === 0 || lado === 2)
            ? [[ax, Math.sign(ax) * CERCA.puerta], [Math.sign(bx) * CERCA.puerta, bx]]
            : [[az, bz]];
        tramos.forEach(([u0, u1]) => {
            [0.6, 1.2, 1.8].forEach(y => {
                const largoTramo = Math.abs(u1 - u0);
                const hilo = new THREE.BoxGeometry(lado % 2 === 0 ? largoTramo : 0.03, 0.03, lado % 2 === 0 ? 0.03 : largoTramo);
                hilo.translate(lado % 2 === 0 ? (u0 + u1) / 2 : ax, y, lado % 2 === 0 ? az : (u0 + u1) / 2);
                alambres.push(hilo.toNonIndexed());
            });
        });
    });
    const cerca = new THREE.Mesh(mergeGeometries(postes), mate(0x6e5a44));
    cerca.castShadow = true;
    scene.add(cerca, new THREE.Mesh(mergeGeometries(alambres), mate(0x9a9a92)));

    /* ---------------- Fábrica de tequila ---------------- */
    const fabrica = new THREE.Group();
    const cal = mate(0xd9c9a6), teja = mate(0x9a4a2f), ladrillo = mate(0x8b3d28), cobre = mate(0xb3733f),
        oscuro = mate(0x2c2622), puertaMadera = mate(0x5b4030);

    function caja(w, h, d, mat, x, y, z) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x, y, z);
        b.castShadow = true;
        b.receiveShadow = true;
        fabrica.add(b);
        return b;
    }
    function techoDosAguas(ancho, largoT, alto, x, y, z) {
        const forma = new THREE.Shape([new THREE.Vector2(-ancho / 2, 0), new THREE.Vector2(ancho / 2, 0), new THREE.Vector2(0, alto)]);
        const g = new THREE.ExtrudeGeometry(forma, { depth: largoT, bevelEnabled: false });
        g.translate(0, 0, -largoT / 2);
        g.rotateY(Math.PI / 2);
        const t = new THREE.Mesh(g, teja);
        t.position.set(x, y, z);
        t.castShadow = true;
        fabrica.add(t);
    }

    // Nave principal (hornos y molienda), anexo (destilación) y bodega
    caja(18, 6.5, 10, cal, 0, 3.25, 0);
    techoDosAguas(11, 19, 3, 0, 6.5, 0);
    caja(8, 4.6, 8, cal, 13, 2.3, 1);
    techoDosAguas(9, 8.6, 2, 13, 4.6, 1);
    caja(18.2, 0.9, 10.2, ladrillo, 0, 0.45, 0);                    // zoclo de ladrillo
    // Portón de arco y ventanas en la fachada que mira a la parcela (+z)
    caja(3, 4, 0.2, puertaMadera, -2, 2, 5.05);
    [-7.5, -4.5, 3.5, 6.5].forEach(x => caja(1.3, 1.6, 0.2, oscuro, x, 4.2, 5.05));
    caja(2, 3, 0.2, puertaMadera, 13, 1.5, 5.05);
    // Chimenea de ladrillo con remate
    const chimenea = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 21, 10), ladrillo);
    chimenea.position.set(-6.5, 10.5, -3.5);
    chimenea.castShadow = true;
    fabrica.add(chimenea);
    const remate = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.9, 0.7, 10), ladrillo);
    remate.position.set(-6.5, 21.2, -3.5);
    fabrica.add(remate);
    // Alambiques de cobre y tanque elevado de agua
    for (let i = 0; i < 3; i++) {
        const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 2.6, 10), cobre);
        cuerpo.position.set(18.6, 1.3, -2.4 + i * 2.4);
        const cuello = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.1, 10), cobre);
        cuello.position.set(18.6, 3.15, -2.4 + i * 2.4);
        cuerpo.castShadow = cuello.castShadow = true;
        fabrica.add(cuerpo, cuello);
    }
    const tanque = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 12), mate(0x7d8085));
    tanque.position.set(6, 9.8, -6.5);
    fabrica.add(tanque);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(0.2, 8.6, 0.2, madera, 6 + a * 1.1, 4.3, -6.5 + b * 1.1));
    // Montón de piñas cocidas junto a la nave
    const pinaMat = mate(0xb0884a);
    for (let i = 0; i < 9; i++) {
        const pina = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), pinaMat);
        pina.position.set(-11 + (i % 3) * 1.3 + rnd() * 0.3, 0.6 + Math.floor(i / 6) * 0.9, 7 + Math.floor((i % 6) / 3) * 1.3);
        pina.castShadow = true;
        fabrica.add(pina);
    }

    fabrica.scale.setScalar(ESCALA);
    fabrica.position.set(FABRICA.x, 0, FABRICA.z);
    fabrica.rotation.y = FABRICA.rot;
    scene.add(fabrica);

    /** Ajusta cielo y bruma a la radiación del año (0 = noche, 1 = pleno sol). */
    function actualizarCielo(t) {
        uniformes.cenit.value.copy(CIELO.cenitNoche).lerp(CIELO.cenitDia, t);
        uniformes.horizonte.value.copy(CIELO.horizonteNoche).lerp(CIELO.horizonteDia, t);
        scene.fog.color.copy(uniformes.horizonte.value);
    }

    return { materialParcela, actualizarCielo };
}
