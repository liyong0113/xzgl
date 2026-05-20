<template>
  <div class="page">
    <el-card>
      <template #header>系统设置</template>
      <el-form label-width="120px" style="max-width:640px">
        <el-form-item label="系统名称"><el-input model-value="润民护工薪资绩效管理系统" disabled /></el-form-item>
        <el-form-item label="默认密码"><el-input model-value="123456" disabled /></el-form-item>
        <el-form-item label="薪资说明"><el-input model-value="薪资发布后可查看，如有疑问请及时反馈。" type="textarea" disabled /></el-form-item>
      </el-form>
    </el-card>
  </div>
</template>
