import re

with open("src/App.jsx", "r") as f:
    content = f.read()

# Add createPortal import
if "from 'react-dom'" not in content:
    content = content.replace("import React, { useState, useEffect } from 'react';", "import React, { useState, useEffect } from 'react';\nimport { createPortal } from 'react-dom';")

# Add GlobalBackButton component
global_btn = """
const GlobalBackButton = ({ onClick }) => {
  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 20, left: 20, zIndex: 9999 }}>
      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClick} className="back-btn">
        ⬅ Артқа
      </motion.button>
    </motion.div>,
    document.body
  );
};
"""
if "GlobalBackButton =" not in content:
    content = content.replace("const DynamicBackground", global_btn + "\nconst DynamicBackground")

# Replace all back button divs
# They might have multiline onClick
pattern = r"<div style=\{\{position: 'absolute', top: 20, left: 20, zIndex: 50\}\}><motion\.button whileHover=\{\{ scale: 1\.1 \}\} whileTap=\{\{ scale: 0\.9 \}\} onClick=\{(.*?)\} className=\"back-btn\">⬅ Артқа</motion\.button></div>"
content = re.sub(pattern, r"<GlobalBackButton onClick={\1} />", content, flags=re.DOTALL)

with open("src/App.jsx", "w") as f:
    f.write(content)
