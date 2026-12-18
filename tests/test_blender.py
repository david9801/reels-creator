"""Construye los modelos con Blender (módulo bpy) en una carpeta temporal y comprueba que salen
iguales en estructura a los que hay en el repo. Si se cambia un script de blender/ y no se
regeneran los GLB, este test falla.

Uso: .venv-blender/bin/python -m unittest discover -s tests -p 'test_*.py'
"""
import json
import os
import struct
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELOS = os.path.join(ROOT, "video", "public", "models")

try:
    import bpy  # noqa: F401
    HAY_BPY = True
except ImportError:
    HAY_BPY = False


def leer_glb(path):
    with open(path, "rb") as f:
        b = f.read()
    assert b[:4] == b"glTF", path
    n = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20:20 + n])


def firma(g):
    """Lo que el montaje necesita de un GLB: nodos, animaciones y morphs (no los bytes exactos)."""
    return {
        "nodos": sorted(n.get("name", "") for n in g["nodes"]),
        "animaciones": sorted(a["name"] for a in g.get("animations", [])),
        "morphs": sorted(json.dumps(m.get("extras", {}).get("targetNames", [])) for m in g["meshes"]),
        "materiales": sorted(m["name"] for m in g.get("materials", [])),
    }


@unittest.skipUnless(HAY_BPY, "bpy no está instalado (ver README)")
class TestBlender(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="reels-modelos-")
        for script in ("characters.py", "sets.py"):
            subprocess.run([sys.executable, os.path.join(ROOT, "blender", script), cls.tmp],
                           check=True, capture_output=True)

    def test_mismos_archivos(self):
        hechos = sorted(f for f in os.listdir(self.tmp) if f.endswith(".glb"))
        repo = sorted(f for f in os.listdir(MODELOS) if f.endswith(".glb"))
        self.assertEqual(hechos, repo)

    def test_glb_del_repo_al_dia(self):
        for f in sorted(os.listdir(self.tmp)):
            with self.subTest(modelo=f):
                self.assertEqual(firma(leer_glb(os.path.join(self.tmp, f))),
                                 firma(leer_glb(os.path.join(MODELOS, f))),
                                 f"{f} no coincide: regenera los modelos (ver README)")

    def test_personajes_de_tamano_razonable(self):
        for p in ("madre", "hijo"):
            tam = os.path.getsize(os.path.join(self.tmp, f"{p}.glb"))
            self.assertLess(tam, 2_000_000, f"{p}.glb pesa demasiado para low-poly")


if __name__ == "__main__":
    unittest.main()
