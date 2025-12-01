// ext4 filesystem implementation

import { BaseFilesystem } from './base.js';
import { checkDependencies, updateResultItem } from '../utils.js';

export class Ext4Filesystem extends BaseFilesystem {
    constructor() {
        super('ext4', [
            {
                id: 'ext4',
                name: 'ext4',
                constants: [
                    { id: 'baseOffsetExt4', label: 'Basis-Offset (Partitionsstart)', unit: 'Bytes', default: '0x100000' },
                    { id: 'blockSizeExt4', label: 'Block-Größe (Superblock-Offset 0x18)', unit: 'Bytes (Log₂)', default: '0x02' },
                    { id: 'blocksPerGroupExt4', label: 'Blocks per Group (Superblock-Offset 0x20)', unit: 'Anzahl', default: '0x8000' },
                    { id: 'inodesPerGroupExt4', label: 'Inodes per Group (Superblock-Offset 0x28)', unit: 'Anzahl', default: '0x2000' },
                    { id: 'inodeSizeExt4', label: 'Inode-Größe (Superblock-Offset 0x58)', unit: 'Bytes', default: '0x100' },
                    { id: 'firstDataBlockExt4', label: 'First Data Block (Superblock-Offset 0x14)', unit: 'Block', default: '0x0' }
                ],
                inputs: [
                    { id: 'inodeNumberExt4', label: 'Inode-Nummer', unit: 'Nummer', placeholder: '0x2' },
                    { id: 'blockNumberExt4', label: 'Block-Nummer', unit: 'Nummer', placeholder: '0x100' },
                    { id: 'blockGroupNumberExt4', label: 'Block Group Nummer', unit: 'Nummer', placeholder: '0x0' }
                ],
                resultGroups: [
                    {
                        name: 'Superblock',
                        results: [
                            { id: 'superblockOffsetExt4', label: 'Superblock Offset', dependencies: ['baseOffsetExt4'], formula: 'Basis-Offset + 1024 Bytes' },
                            { id: 'blockSizeBytesExt4', label: 'Block-Größe (Bytes)', dependencies: ['blockSizeExt4'], formula: '1024 << Block-Größe' }
                        ]
                    },
                    {
                        name: 'Block Group Descriptor',
                        results: [
                            { id: 'blockGroupDescTableOffsetExt4', label: 'Block Group Descriptor Tabelle', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'firstDataBlockExt4'], formula: 'Basis-Offset + ((First Data Block + 1) × Block-Größe)' },
                            { id: 'specificBlockGroupDescOffsetExt4', label: 'Spezifischer Block Group Descriptor', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'firstDataBlockExt4', 'blockGroupNumberExt4'], formula: 'BGD Tabelle + (Block Group Nummer × 32)' }
                        ]
                    },
                    {
                        name: 'Inode-Berechnungen',
                        results: [
                            { id: 'inodeBlockGroupExt4', label: 'Inode Block Group', dependencies: ['inodeNumberExt4', 'inodesPerGroupExt4'], formula: '(Inode-Nummer - 1) ÷ Inodes per Group' },
                            { id: 'inodeIndexInGroupExt4', label: 'Inode Index innerhalb Group', dependencies: ['inodeNumberExt4', 'inodesPerGroupExt4'], formula: '(Inode-Nummer - 1) % Inodes per Group' },
                            { id: 'inodeTableBlockExt4', label: 'Inode Table Start Block', dependencies: ['blockGroupNumberExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'], formula: 'First Data Block + (Block Group × Blocks per Group) + Offset' },
                            { id: 'inodeOffsetExt4', label: 'Spezifischer Inode Offset', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeNumberExt4', 'inodesPerGroupExt4', 'inodeSizeExt4'], formula: 'Inode Table Offset + (Inode Index × Inode-Größe)' }
                        ]
                    },
                    {
                        name: 'Block-Berechnungen',
                        results: [
                            { id: 'blockOffsetExt4', label: 'Spezifischer Block Offset', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'blockNumberExt4'], formula: 'Basis-Offset + (Block-Nummer × Block-Größe)' },
                            { id: 'blockGroupFromBlockExt4', label: 'Block Group aus Block-Nummer', dependencies: ['blockNumberExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'], formula: '(Block-Nummer - First Data Block) ÷ Blocks per Group' }
                        ]
                    },
                    {
                        name: 'Reservierte Inodes',
                        results: [
                            { id: 'badBlocksInodeExt4', label: 'Bad Blocks Inode (1)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (0 × Inode-Größe)' },
                            { id: 'rootDirInodeExt4', label: 'Root Directory Inode (2)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (1 × Inode-Größe)' },
                            { id: 'aclIndexInodeExt4', label: 'ACL Index Inode (3)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (2 × Inode-Größe)' },
                            { id: 'aclDataInodeExt4', label: 'ACL Data Inode (4)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (3 × Inode-Größe)' },
                            { id: 'bootLoaderInodeExt4', label: 'Boot Loader Inode (5)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (4 × Inode-Größe)' },
                            { id: 'undeleteDirInodeExt4', label: 'Undelete Directory Inode (6)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (5 × Inode-Größe)' },
                            { id: 'reservedGroupDescInodeExt4', label: 'Reserved Group Descriptors Inode (7)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (6 × Inode-Größe)' },
                            { id: 'journalInodeExt4', label: 'Journal Inode (8)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (7 × Inode-Größe)' },
                            { id: 'excludeInodeExt4', label: 'Exclude Inode (9)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (8 × Inode-Größe)' },
                            { id: 'replicaInodeExt4', label: 'Replica Inode (10)', dependencies: ['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4'], formula: 'Inode Table + (9 × Inode-Größe)' }
                        ]
                    }
                ],
                formulas: [
                    { name: 'Superblock Offset', expression: 'Partitions-Start + 1024 Bytes (immer fest)' },
                    { name: 'Block-Größe (Bytes)', expression: '1024 << s_log_block_size (aus Offset 0x18)' },
                    { name: 'Block Group Descriptor Tabelle', expression: 'Basis-Offset + ((First Data Block + 1) × Block-Größe)' },
                    { name: 'Spezifischer Block Group Descriptor', expression: 'BGD Tabelle + (Block Group Nummer × 32 Bytes)' },
                    { name: 'Inode Block Group', expression: '(Inode-Nummer - 1) ÷ Inodes per Group' },
                    { name: 'Inode Index', expression: '(Inode-Nummer - 1) % Inodes per Group' },
                    { name: 'Inode Offset', expression: 'Inode Table Start + (Inode Index × Inode-Größe)' },
                    { name: 'Block Offset', expression: 'Basis-Offset + (Block-Nummer × Block-Größe)' },
                    { name: 'Block Group aus Block', expression: '(Block-Nummer - First Data Block) ÷ Blocks per Group' }
                ]
            }
        ]);
    }

    calculate(variantId) {
        if (variantId !== 'ext4') return;

        const values = this.getInputValues(variantId);
        const results = {};

        this.calculateExt4(values, results);
    }

    calculateExt4(values, results) {
        // Calculate actual block size from log2 value
        // s_log_block_size is stored as log2(block_size) - 10
        // So actual block size = 1024 << s_log_block_size
        const blockSizeBytes = 1024 << values.blockSizeExt4;

        // Superblock is always at offset 1024 from partition start
        if (checkDependencies(['baseOffsetExt4'])) {
            results.superblockOffset = values.baseOffsetExt4 + 1024;
            updateResultItem('superblockOffsetExt4', results.superblockOffset, true,
                `0x${values.baseOffsetExt4.toString(16).toUpperCase()} + 0x400 = 0x${results.superblockOffset.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('superblockOffsetExt4', 0, false);
        }

        // Block size in bytes
        if (checkDependencies(['blockSizeExt4'])) {
            results.blockSizeBytes = blockSizeBytes;
            updateResultItem('blockSizeBytesExt4', results.blockSizeBytes, true,
                `1024 << ${values.blockSizeExt4} = 0x${results.blockSizeBytes.toString(16).toUpperCase()} (${results.blockSizeBytes} Bytes)`);
        } else {
            updateResultItem('blockSizeBytesExt4', 0, false);
        }

        // Block Group Descriptor Table starts after the superblock
        // Location: (first_data_block + 1) * block_size
        if (checkDependencies(['baseOffsetExt4', 'blockSizeExt4', 'firstDataBlockExt4'])) {
            results.blockGroupDescTableOffset = values.baseOffsetExt4 + ((values.firstDataBlockExt4 + 1) * blockSizeBytes);
            updateResultItem('blockGroupDescTableOffsetExt4', results.blockGroupDescTableOffset, true,
                `0x${values.baseOffsetExt4.toString(16).toUpperCase()} + ((0x${values.firstDataBlockExt4.toString(16).toUpperCase()} + 1) × 0x${blockSizeBytes.toString(16).toUpperCase()}) = 0x${results.blockGroupDescTableOffset.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('blockGroupDescTableOffsetExt4', 0, false);
        }

        // Specific Block Group Descriptor (each descriptor is 32 bytes in ext2/3, 64 bytes in ext4 with 64bit feature)
        // Using 32 bytes as default for compatibility
        if (checkDependencies(['baseOffsetExt4', 'blockSizeExt4', 'firstDataBlockExt4', 'blockGroupNumberExt4'])
            && results.blockGroupDescTableOffset !== undefined) {
            const bgdSize = 32; // Block Group Descriptor size
            results.specificBlockGroupDescOffset = results.blockGroupDescTableOffset + (values.blockGroupNumberExt4 * bgdSize);
            updateResultItem('specificBlockGroupDescOffsetExt4', results.specificBlockGroupDescOffset, true,
                `0x${results.blockGroupDescTableOffset.toString(16).toUpperCase()} + (0x${values.blockGroupNumberExt4.toString(16).toUpperCase()} × 0x${bgdSize.toString(16).toUpperCase()}) = 0x${results.specificBlockGroupDescOffset.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('specificBlockGroupDescOffsetExt4', 0, false);
        }

        // Inode calculations
        if (checkDependencies(['inodeNumberExt4', 'inodesPerGroupExt4'])) {
            // Inodes are numbered starting from 1
            const inodeIndex = values.inodeNumberExt4 - 1;
            results.inodeBlockGroup = Math.floor(inodeIndex / values.inodesPerGroupExt4);
            results.inodeIndexInGroup = inodeIndex % values.inodesPerGroupExt4;

            updateResultItem('inodeBlockGroupExt4', results.inodeBlockGroup, true,
                `(0x${values.inodeNumberExt4.toString(16).toUpperCase()} - 1) ÷ 0x${values.inodesPerGroupExt4.toString(16).toUpperCase()} = 0x${results.inodeBlockGroup.toString(16).toUpperCase()}`);

            updateResultItem('inodeIndexInGroupExt4', results.inodeIndexInGroup, true,
                `(0x${values.inodeNumberExt4.toString(16).toUpperCase()} - 1) % 0x${values.inodesPerGroupExt4.toString(16).toUpperCase()} = 0x${results.inodeIndexInGroup.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('inodeBlockGroupExt4', 0, false);
            updateResultItem('inodeIndexInGroupExt4', 0, false);
        }

        // Inode table block for a specific block group
        // Note: In practice, you'd read the inode table block address from the block group descriptor
        // Here we calculate a placeholder showing the structure
        if (checkDependencies(['blockGroupNumberExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'])) {
            results.inodeTableBlock = values.firstDataBlockExt4 + (values.blockGroupNumberExt4 * values.blocksPerGroupExt4) + 3; // +3 is approximate (superblock, bgd, bitmaps)
            updateResultItem('inodeTableBlockExt4', results.inodeTableBlock, true,
                `0x${values.firstDataBlockExt4.toString(16).toUpperCase()} + (0x${values.blockGroupNumberExt4.toString(16).toUpperCase()} × 0x${values.blocksPerGroupExt4.toString(16).toUpperCase()}) + 3 ≈ Block 0x${results.inodeTableBlock.toString(16).toUpperCase()} (Hinweis: Exakte Position aus BGD lesen)`);
        } else {
            updateResultItem('inodeTableBlockExt4', 0, false);
        }

        // Specific inode offset
        // This calculation assumes we know the inode table location
        // In reality, you'd read bg_inode_table from the block group descriptor
        if (checkDependencies(['baseOffsetExt4', 'blockSizeExt4', 'inodeNumberExt4', 'inodesPerGroupExt4', 'inodeSizeExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'])
            && results.inodeBlockGroup !== undefined && results.inodeIndexInGroup !== undefined) {

            // Approximate inode table location (in practice, read from BGD at offset 0x08)
            const inodeTableBlock = values.firstDataBlockExt4 + (results.inodeBlockGroup * values.blocksPerGroupExt4) + 3;
            const inodeTableOffset = values.baseOffsetExt4 + (inodeTableBlock * blockSizeBytes);
            results.inodeOffset = inodeTableOffset + (results.inodeIndexInGroup * values.inodeSizeExt4);

            updateResultItem('inodeOffsetExt4', results.inodeOffset, true,
                `Inode Table Start + (0x${results.inodeIndexInGroup.toString(16).toUpperCase()} × 0x${values.inodeSizeExt4.toString(16).toUpperCase()}) = 0x${results.inodeOffset.toString(16).toUpperCase()} (BGD-abhängig)`);
        } else {
            updateResultItem('inodeOffsetExt4', 0, false);
        }

        // Specific block offset
        if (checkDependencies(['baseOffsetExt4', 'blockSizeExt4', 'blockNumberExt4'])) {
            results.blockOffset = values.baseOffsetExt4 + (values.blockNumberExt4 * blockSizeBytes);
            updateResultItem('blockOffsetExt4', results.blockOffset, true,
                `0x${values.baseOffsetExt4.toString(16).toUpperCase()} + (0x${values.blockNumberExt4.toString(16).toUpperCase()} × 0x${blockSizeBytes.toString(16).toUpperCase()}) = 0x${results.blockOffset.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('blockOffsetExt4', 0, false);
        }

        // Block group from block number
        if (checkDependencies(['blockNumberExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'])) {
            results.blockGroupFromBlock = Math.floor((values.blockNumberExt4 - values.firstDataBlockExt4) / values.blocksPerGroupExt4);
            updateResultItem('blockGroupFromBlockExt4', results.blockGroupFromBlock, true,
                `(0x${values.blockNumberExt4.toString(16).toUpperCase()} - 0x${values.firstDataBlockExt4.toString(16).toUpperCase()}) ÷ 0x${values.blocksPerGroupExt4.toString(16).toUpperCase()} = 0x${results.blockGroupFromBlock.toString(16).toUpperCase()}`);
        } else {
            updateResultItem('blockGroupFromBlockExt4', 0, false);
        }

        // Reserved inodes (assuming block group 0 for these calculations)
        if (checkDependencies(['baseOffsetExt4', 'blockSizeExt4', 'inodeSizeExt4', 'blocksPerGroupExt4', 'firstDataBlockExt4'])) {
            // Inode table for block group 0 (approximate)
            const inodeTableBlock0 = values.firstDataBlockExt4 + 3;
            const inodeTableOffset0 = values.baseOffsetExt4 + (inodeTableBlock0 * blockSizeBytes);

            const reservedInodes = [
                { id: 'badBlocksInodeExt4', num: 0, name: 'Bad Blocks' },
                { id: 'rootDirInodeExt4', num: 1, name: 'Root Directory' },
                { id: 'aclIndexInodeExt4', num: 2, name: 'ACL Index' },
                { id: 'aclDataInodeExt4', num: 3, name: 'ACL Data' },
                { id: 'bootLoaderInodeExt4', num: 4, name: 'Boot Loader' },
                { id: 'undeleteDirInodeExt4', num: 5, name: 'Undelete Directory' },
                { id: 'reservedGroupDescInodeExt4', num: 6, name: 'Reserved Group Descriptors' },
                { id: 'journalInodeExt4', num: 7, name: 'Journal' },
                { id: 'excludeInodeExt4', num: 8, name: 'Exclude' },
                { id: 'replicaInodeExt4', num: 9, name: 'Replica' }
            ];

            reservedInodes.forEach(inode => {
                const offset = inodeTableOffset0 + (inode.num * values.inodeSizeExt4);
                updateResultItem(inode.id, offset, true,
                    `Inode Table + (${inode.num} × 0x${values.inodeSizeExt4.toString(16).toUpperCase()}) = 0x${offset.toString(16).toUpperCase()}`);
            });
        } else {
            const reservedInodeIds = ['badBlocksInodeExt4', 'rootDirInodeExt4', 'aclIndexInodeExt4',
                'aclDataInodeExt4', 'bootLoaderInodeExt4', 'undeleteDirInodeExt4',
                'reservedGroupDescInodeExt4', 'journalInodeExt4', 'excludeInodeExt4', 'replicaInodeExt4'];
            reservedInodeIds.forEach(id => updateResultItem(id, 0, false));
        }
    }
}
