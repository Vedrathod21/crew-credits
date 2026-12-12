from setuptools import setup, find_packages

setup(
    name="crew-credits",
    version="0.1.0",
    description="CLOUD DYNASTY — CREW CREDITS Protocol Foundation v0.1",
    author="Cloud Dynasty",
    package_dir={"": "src"},
    packages=find_packages(where="src"),
    python_requires=">=3.9",
    install_requires=[
        "cryptography>=41.0.0",
    ],
    extras_require={
        "dev": ["pytest>=7.0.0", "pytest-cov>=4.0.0"],
    },
)
